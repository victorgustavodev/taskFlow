import { Router, type Response } from "express";
import type { ColumnColor, ColumnStore } from "./columns.js";

const validColors = new Set<ColumnColor>([
  "secondary",
  "info",
  "success",
  "warning",
  "destructive",
]);

type ProjectParams = { projectId: string };
type ColumnParams = ProjectParams & { columnId: string };

function invalidColumn(response: Response, error: string) {
  return response.status(400).json({ code: "INVALID_COLUMN", error });
}

function projectNotFound(response: Response) {
  return response
    .status(404)
    .json({ code: "PROJECT_NOT_FOUND", error: "Projeto não encontrado" });
}

function columnNotFound(response: Response) {
  return response
    .status(404)
    .json({ code: "COLUMN_NOT_FOUND", error: "Coluna não encontrada" });
}

export function createColumnRouter(columnStore: ColumnStore) {
  const columns = Router({ mergeParams: true });

  columns.use<ProjectParams>((request, response, next) => {
    if (request.params.projectId.includes("\0")) return projectNotFound(response);
    next();
  });

  columns.param("columnId", (_request, response, next, columnId: string) => {
    if (columnId.includes("\0")) return columnNotFound(response);
    next();
  });

  columns.get<ProjectParams>("/", async (request, response) => {
    const list = await columnStore.list(
      response.locals.userId,
      request.params.projectId,
    );
    if (!list) return projectNotFound(response);
    return response.json({ columns: list });
  });

  columns.post<ProjectParams>("/", async (request, response) => {
    const body = request.body as Record<string, unknown> | undefined;
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    if (!title || Array.from(title).length > 60 || title.includes("\0")) {
      return invalidColumn(
        response,
        "Informe um nome de coluna com 1 a 60 caracteres",
      );
    }

    const rawColor = body?.color;
    let color: ColumnColor = "secondary";
    if (rawColor !== undefined) {
      if (
        typeof rawColor !== "string" ||
        !validColors.has(rawColor as ColumnColor)
      ) {
        return invalidColumn(response, "Cor da coluna inválida");
      }
      color = rawColor as ColumnColor;
    }

    const column = await columnStore.create(
      response.locals.userId,
      request.params.projectId,
      { title, color },
    );
    if (!column) return projectNotFound(response);
    return response.status(201).json({ column });
  });

  columns.patch<ColumnParams>("/:columnId", async (request, response) => {
    const body = request.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return invalidColumn(response, "Envie os dados da coluna");
    }

    const changes: { title?: string; color?: ColumnColor } = {};
    if ("title" in body) {
      const title = typeof body.title === "string" ? body.title.trim() : "";
      if (!title || Array.from(title).length > 60 || title.includes("\0")) {
        return invalidColumn(
          response,
          "Informe um nome de coluna com 1 a 60 caracteres",
        );
      }
      changes.title = title;
    }
    if ("color" in body) {
      if (
        typeof body.color !== "string" ||
        !validColors.has(body.color as ColumnColor)
      ) {
        return invalidColumn(response, "Cor da coluna inválida");
      }
      changes.color = body.color as ColumnColor;
    }
    if (Object.keys(changes).length === 0) {
      return invalidColumn(response, "Informe ao menos um campo para atualizar");
    }

    const column = await columnStore.update(
      response.locals.userId,
      request.params.projectId,
      request.params.columnId,
      changes,
    );
    if (!column) return columnNotFound(response);
    return response.json({ column });
  });

  columns.delete<ColumnParams>("/:columnId", async (request, response) => {
    const result = await columnStore.delete(
      response.locals.userId,
      request.params.projectId,
      request.params.columnId,
    );
    if (result.status === "notFound") return columnNotFound(response);
    if (result.status === "lastColumn") {
      return invalidColumn(
        response,
        "O quadro precisa manter pelo menos uma coluna",
      );
    }
    return response.json({
      deleted: true,
      fallbackKey: result.fallbackKey,
    });
  });

  return columns;
}
