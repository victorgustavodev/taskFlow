import express from "express";
import bcrypt from "bcryptjs";
import { randomBytes, createHash } from "node:crypto";
import type { ProjectStore } from "./projects.js";
import { createColumnRouter } from "./column-routes.js";
import { createTaskRouter } from "./task-routes.js";
import { metricsMiddleware, renderMetrics } from "./metrics.js";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
};

export type AuthSession = {
  tokenHash: string;
  expiresAt: Date;
  user: AuthUser;
};

export type AuthStore = {
  findUserByEmail(email: string): Promise<AuthUser | null>;
  createUser(
    name: string,
    email: string,
    passwordHash: string,
  ): Promise<AuthUser>;
  createSession(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void>;
  findSessionByTokenHash(tokenHash: string): Promise<AuthSession | null>;
  deleteSessionByTokenHash(tokenHash: string): Promise<void>;
};

const COOKIE_NAME = "taskflow_session";
const SESSION_DAYS = 7;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const memberErrors = {
  projectNotFound: {
    status: 404,
    code: "PROJECT_NOT_FOUND",
    error: "Projeto não encontrado",
  },
  ownerRequired: {
    status: 403,
    code: "OWNER_REQUIRED",
    error: "Apenas o proprietário pode adicionar membros",
  },
  userNotFound: {
    status: 404,
    code: "USER_NOT_FOUND",
    error: "Este e-mail ainda não possui uma conta cadastrada",
  },
  alreadyMember: {
    status: 409,
    code: "MEMBER_ALREADY_EXISTS",
    error: "Esta conta já faz parte do projeto",
  },
};

function normalizeEmail(email: string) {
  return email.trim().toLowerCase().replace(/\s+/g, "");
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function readCookie(request: express.Request) {
  const cookies = request.headers.cookie;
  if (!cookies) return null;
  const prefix = `${COOKIE_NAME}=`;
  const part = cookies
    .split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(prefix));
  if (!part) return null;
  try {
    return decodeURIComponent(part.slice(prefix.length));
  } catch {
    return null;
  }
}

function isCookieSecure() {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  return process.env.NODE_ENV === "production";
}

function setSessionCookie(
  response: express.Response,
  token: string,
  expiresAt: Date,
) {
  const secure = isCookieSecure();
  response.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_DAYS * 24 * 60 * 60}${secure ? "; Secure" : ""}`,
  );
  void expiresAt;
}

function clearSessionCookie(response: express.Response) {
  const secure = isCookieSecure();
  response.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`,
  );
}

async function requireSession(
  request: express.Request,
  response: express.Response,
  authStore?: AuthStore,
) {
  if (!authStore) {
    response
      .status(503)
      .json({ error: "Serviço de autenticação indisponível" });
    return null;
  }
  const token = readCookie(request);
  if (!token) {
    response.status(401).json({ error: "Sessão necessária" });
    return null;
  }
  const session = await authStore.findSessionByTokenHash(hashToken(token));
  if (!session || session.expiresAt <= new Date()) {
    response.status(401).json({ error: "Sessão inválida ou expirada" });
    return null;
  }
  return session;
}

export function createApp(
  checkDatabase: () => Promise<void>,
  authStore?: AuthStore,
  projectStore?: ProjectStore,
) {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json());
  app.set("trust proxy", 1);
  app.use(metricsMiddleware);

  app.get("/metrics", renderMetrics);

  app.get("/api/health", async (_request, response) => {
    response.set("Cache-Control", "no-store");

    try {
      await checkDatabase();
      response.status(200).json({ status: "ok", database: "up" });
    } catch {
      response.status(503).json({ status: "unavailable", database: "down" });
    }
  });

  app.post("/api/auth/register", async (request, response) => {
    if (!authStore)
      return response
        .status(503)
        .json({ error: "Serviço de autenticação indisponível" });

    const name =
      typeof request.body?.name === "string" ? request.body.name.trim() : "";
    const email =
      typeof request.body?.email === "string"
        ? normalizeEmail(request.body.email)
        : "";
    const password =
      typeof request.body?.password === "string" ? request.body.password : "";

    if (name.length < 2)
      return response.status(400).json({ error: "Informe seu nome" });
    if (!EMAIL_PATTERN.test(email))
      return response.status(400).json({ error: "E-mail inválido" });
    if (password.length < 8)
      return response
        .status(400)
        .json({ error: "A senha deve ter pelo menos 8 caracteres" });

    try {
      if (await authStore.findUserByEmail(email)) {
        return response
          .status(409)
          .json({ error: "Este e-mail já está cadastrado" });
      }
      const passwordHash = await bcrypt.hash(password, 12);
      const user = await authStore.createUser(name, email, passwordHash);
      const token = randomBytes(32).toString("hex");
      const expiresAt = new Date(
        Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000,
      );
      await authStore.createSession(user.id, hashToken(token), expiresAt);
      setSessionCookie(response, token, expiresAt);
      return response
        .status(201)
        .json({ user: { id: user.id, name: user.name, email: user.email } });
    } catch {
      return response
        .status(500)
        .json({ error: "Não foi possível criar a conta" });
    }
  });

  app.post("/api/auth/login", async (request, response) => {
    if (!authStore)
      return response
        .status(503)
        .json({ error: "Serviço de autenticação indisponível" });
    const email =
      typeof request.body?.email === "string"
        ? normalizeEmail(request.body.email)
        : "";
    const password =
      typeof request.body?.password === "string" ? request.body.password : "";

    try {
      const user = await authStore.findUserByEmail(email);
      if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        return response
          .status(401)
          .json({ error: "E-mail ou senha inválidos" });
      }

      const token = randomBytes(32).toString("hex");
      const expiresAt = new Date(
        Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000,
      );
      await authStore.createSession(user.id, hashToken(token), expiresAt);
      setSessionCookie(response, token, expiresAt);
      return response.json({
        user: { id: user.id, name: user.name, email: user.email },
      });
    } catch {
      return response.status(500).json({ error: "Não foi possível entrar" });
    }
  });

  app.get("/api/auth/me", async (request, response) => {
    const session = await requireSession(request, response, authStore);
    if (!session) return;
    return response.json({
      user: {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
      },
    });
  });

  app.post("/api/auth/logout", async (request, response) => {
    const token = readCookie(request);
    if (token && authStore)
      await authStore.deleteSessionByTokenHash(hashToken(token));
    clearSessionCookie(response);
    return response.status(204).send();
  });

  if (projectStore) {
    const projects = express.Router();

    projects.use(async (request, response, next) => {
      response.set("Cache-Control", "no-store");
      const session = await requireSession(request, response, authStore);
      if (!session) return;

      response.locals.userId = session.user.id;
      next();
    });

    projects.post("/", async (request, response) => {
      const name =
        typeof request.body?.name === "string" ? request.body.name.trim() : "";
      if (!name || name.includes("\0") || Array.from(name).length > 120) {
        return response
          .status(400)
          .json({
            error: "Informe um nome de projeto válido com 1 a 120 caracteres",
          });
      }

      const project = await projectStore.create(response.locals.userId, name);
      return response
        .location(`/api/projects/${project.id}`)
        .status(201)
        .json({ project });
    });

    projects.get("/", async (_request, response) => {
      const projects = await projectStore.list(response.locals.userId);
      return response.json({ projects });
    });

    projects.get("/:projectId", async (request, response) => {
      const project = await projectStore.find(
        response.locals.userId,
        request.params.projectId,
      );
      if (!project)
        return response.status(404).json({ error: "Projeto não encontrado" });

      return response.json({ project });
    });

    projects.get("/:projectId/members", async (request, response) => {
      const members = await projectStore.listMembers(
        response.locals.userId,
        request.params.projectId,
      );
      if (!members) {
        const { status, code, error } = memberErrors.projectNotFound;
        return response.status(status).json({ code, error });
      }

      return response.json({ members });
    });

    projects.post("/:projectId/members", async (request, response) => {
      const email =
        typeof request.body?.email === "string"
          ? normalizeEmail(request.body.email)
          : "";
      if (!EMAIL_PATTERN.test(email) || email.includes("\0")) {
        return response
          .status(400)
          .json({ code: "INVALID_EMAIL", error: "E-mail inválido" });
      }

      const result = await projectStore.addMember(
        response.locals.userId,
        request.params.projectId,
        email,
      );
      if (result.status === "created")
        return response.status(201).json({ member: result.member });

      const { status, code, error } = memberErrors[result.status];
      return response.status(status).json({ code, error });
    });

    projects.delete("/:projectId/members/:userId", async (request, response) => {
      const result = await projectStore.removeMember(
        response.locals.userId,
        request.params.projectId,
        request.params.userId,
      );
      if (result.status === "removed") return response.status(204).end();
      if (result.status === "cannotRemoveOwner") {
        return response.status(400).json({
          code: "CANNOT_REMOVE_OWNER",
          error: "O proprietário não pode ser removido do projeto",
        });
      }
      if (result.status === "memberNotFound") {
        return response.status(404).json({
          code: "MEMBER_NOT_FOUND",
          error: "Membro não encontrado no projeto",
        });
      }
      const { status, code, error } = memberErrors[result.status];
      return response.status(status).json({ code, error });
    });

    projects.use("/:projectId/columns", createColumnRouter(projectStore.columns));
    projects.use("/:projectId/tasks", createTaskRouter(projectStore.tasks));

    const handleProjectError: express.ErrorRequestHandler = (
      error,
      _request,
      response,
      next,
    ) => {
      if (response.headersSent) return next(error);
      response
        .status(500)
        .json({ error: "Não foi possível concluir a operação do projeto" });
    };
    projects.use(handleProjectError);
    app.use("/api/projects", projects);
  }

  return app;
}
