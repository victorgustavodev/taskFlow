import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import type { AuthStore, AuthUser, AuthSession } from "../src/app.js";
import { createApp } from "../src/app.js";
import type { ProjectStore } from "../src/projects.js";

type CookieJar = Map<string, string>;

function readSessionCookie(response: Response) {
  const setCookie = response.headers.get("set-cookie");
  const match = setCookie?.match(/(?:^|;\s*)taskflow_session=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function request(
  baseUrl: string,
  cookies: CookieJar,
  path: string,
  init: RequestInit = {},
) {
  const cookie = [...cookies.entries()]
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
  const headers = new Headers(init.headers);
  if (cookie) headers.set("Cookie", cookie);

  const response = await fetch(`${baseUrl}${path}`, { ...init, headers });
  const updatedCookie = readSessionCookie(response);
  if (updatedCookie) cookies.set("taskflow_session", updatedCookie);
  return response;
}

function createStores() {
  const users = new Map<string, AuthUser>();
  const usersByEmail = new Map<string, AuthUser>();
  const sessions = new Map<string, AuthSession>();
  const projects = new Map<
    string,
    { id: string; name: string; createdAt: Date; updatedAt: Date }
  >();
  const memberships = new Map<string, "OWNER" | "MEMBER">();
  const tasks = new Map<
    string,
    {
      id: string;
      projectId: string;
      title: string;
      description: string | null;
      dueDate: string | null;
      priority: "LOW" | "MEDIUM" | "HIGH";
      status: "TODO" | "IN_PROGRESS" | "DONE";
      createdAt: Date;
      updatedAt: Date;
    }
  >();
  let sequence = 0;
  const nextId = (prefix: string) => `${prefix}-${++sequence}`;

  const authStore: AuthStore = {
    async findUserByEmail(email) {
      return usersByEmail.get(email) ?? null;
    },
    async createUser(name, email, passwordHash) {
      const user = { id: nextId("user"), name, email, passwordHash };
      users.set(user.id, user);
      usersByEmail.set(email, user);
      return user;
    },
    async createSession(userId, tokenHash, expiresAt) {
      const user = users.get(userId);
      if (!user) throw new Error("Unknown user");
      sessions.set(tokenHash, { tokenHash, expiresAt, user });
    },
    async findSessionByTokenHash(tokenHash) {
      return sessions.get(tokenHash) ?? null;
    },
    async deleteSessionByTokenHash(tokenHash) {
      sessions.delete(tokenHash);
    },
  };

  const projectStore: ProjectStore = {
    tasks: {
      async list(userId, projectId) {
        if (!memberships.has(`${projectId}:${userId}`)) return null;
        return [...tasks.values()]
          .filter((task) => task.projectId === projectId)
          .sort(
            (left, right) =>
              left.createdAt.getTime() - right.createdAt.getTime() ||
              left.id.localeCompare(right.id),
          );
      },
      async create(userId, projectId, data) {
        if (!memberships.has(`${projectId}:${userId}`)) return null;
        const now = new Date();
        const task = {
          id: nextId("task"),
          projectId,
          title: data.title,
          description: data.description ?? null,
          dueDate: data.dueDate?.toISOString().slice(0, 10) ?? null,
          priority: data.priority ?? "MEDIUM",
          status: data.status ?? "TODO",
          createdAt: now,
          updatedAt: now,
        };
        tasks.set(task.id, task);
        return task;
      },
      async update(userId, projectId, taskId, data) {
        if (!memberships.has(`${projectId}:${userId}`)) return null;
        const task = tasks.get(taskId);
        if (!task || task.projectId !== projectId) return null;
        const updated = {
          ...task,
          ...data,
          dueDate:
            data.dueDate === undefined
              ? task.dueDate
              : data.dueDate?.toISOString().slice(0, 10) ?? null,
          updatedAt: new Date(),
        };
        tasks.set(taskId, updated);
        return updated;
      },
      async delete(userId, projectId, taskId) {
        if (!memberships.has(`${projectId}:${userId}`)) return false;
        const task = tasks.get(taskId);
        if (!task || task.projectId !== projectId) return false;
        return tasks.delete(taskId);
      },
    },
    async create(userId, name) {
      const now = new Date();
      const project = { id: nextId("project"), name, createdAt: now, updatedAt: now };
      projects.set(project.id, project);
      memberships.set(`${project.id}:${userId}`, "OWNER");
      return { ...project, role: "OWNER" as const };
    },
    async list(userId) {
      return [...projects.entries()]
        .filter(([projectId]) => memberships.has(`${projectId}:${userId}`))
        .map(([projectId, project]) => ({
          ...project,
          role: memberships.get(`${projectId}:${userId}`)!,
        }));
    },
    async find(userId, projectId) {
      const role = memberships.get(`${projectId}:${userId}`);
      const project = projects.get(projectId);
      if (!role || !project) return null;
      return { ...project, role };
    },
    async listMembers(userId, projectId) {
      const requester = memberships.get(`${projectId}:${userId}`);
      if (!requester) return null;
      const result = [];
      for (const [key, role] of memberships) {
        const [memberProjectId, memberUserId] = key.split(":");
        if (memberProjectId !== projectId) continue;
        const user = users.get(memberUserId);
        if (user) result.push({ id: user.id, name: user.name, email: user.email, role });
      }
      return result;
    },
    async addMember(ownerId, projectId, email) {
      if (!projects.has(projectId)) return { status: "projectNotFound" as const };
      if (memberships.get(`${projectId}:${ownerId}`) !== "OWNER")
        return { status: "ownerRequired" as const };
      const user = usersByEmail.get(email);
      if (!user) return { status: "userNotFound" as const };
      if (memberships.has(`${projectId}:${user.id}`))
        return { status: "alreadyMember" as const };
      memberships.set(`${projectId}:${user.id}`, "MEMBER");
      return {
        status: "created" as const,
        member: { id: user.id, name: user.name, email: user.email, role: "MEMBER" as const },
      };
    },
  };

  return { authStore, projectStore };
}

test("owner, member and outsider cover the project acceptance flow", async (context) => {
  const stores = createStores();
  const server = createApp(
    async () => {},
    stores.authStore,
    stores.projectStore,
  ).listen(0, "127.0.0.1");
  await once(server, "listening");
  context.after(() => server.close());
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const ownerCookies = new Map<string, string>();
  const memberCookies = new Map<string, string>();
  const outsiderCookies = new Map<string, string>();

  async function register(cookies: CookieJar, name: string, email: string) {
    const response = await request(baseUrl, cookies, "/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password: "senha123" }),
    });
    assert.equal(response.status, 201);
  }

  await register(ownerCookies, "Proprietario", "owner@example.com");
  await register(memberCookies, "Membro", "member@example.com");
  await register(outsiderCookies, "Terceira conta", "outsider@example.com");

  const ownerProjectResponse = await request(
    baseUrl,
    ownerCookies,
    "/api/projects",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Projeto integrado" }),
    },
  );
  assert.equal(ownerProjectResponse.status, 201);
  const ownerProject = await ownerProjectResponse.json();
  const projectId = ownerProject.project.id;

  const addMemberResponse = await request(
    baseUrl,
    ownerCookies,
    `/api/projects/${projectId}/members`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "member@example.com" }),
    },
  );
  assert.equal(addMemberResponse.status, 201);

  const memberTaskResponse = await request(
    baseUrl,
    memberCookies,
    `/api/projects/${projectId}/tasks`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Validar integração",
        priority: "HIGH",
        status: "TODO",
      }),
    },
  );
  assert.equal(memberTaskResponse.status, 201);
  const memberTask = await memberTaskResponse.json();

  const moveTaskResponse = await request(
    baseUrl,
    memberCookies,
    `/api/projects/${projectId}/tasks/${memberTask.task.id}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "DONE" }),
    },
  );
  assert.equal(moveTaskResponse.status, 200);
  assert.equal((await moveTaskResponse.json()).task.status, "DONE");

  const outsiderProjectResponse = await request(
    baseUrl,
    outsiderCookies,
    `/api/projects/${projectId}`,
  );
  assert.equal(outsiderProjectResponse.status, 404);

  const outsiderTasksResponse = await request(
    baseUrl,
    outsiderCookies,
    `/api/projects/${projectId}/tasks`,
  );
  assert.equal(outsiderTasksResponse.status, 404);
});
