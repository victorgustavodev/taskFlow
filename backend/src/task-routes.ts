import { Router, type Response } from "express";
import type { TaskChanges, TaskStore } from "./tasks.js";

const taskFields = new Set([
  "title",
  "description",
  "dueDate",
  "priority",
  "status",
]);
const invalidDueDate = "Informe uma data de prazo válida no formato AAAA-MM-DD ou nula";

function readTaskChanges(body: unknown): TaskChanges | string {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Envie um objeto JSON com os dados da tarefa";
  }

  const input = body as Record<string, unknown>;
  const fields = Object.keys(input);
  if (fields.length === 0 || fields.some((field) => !taskFields.has(field))) {
    return "Informe pelo menos um campo válido da tarefa e use apenas campos editáveis";
  }

  const changes: TaskChanges = {};
  if ("title" in input) {
    const title = typeof input.title === "string" ? input.title.trim() : "";
    if (!title || title.includes("\0")) return "Informe um título válido";
    changes.title = title;
  }

  if ("description" in input) {
    const { description } = input;
    if (
      description !== null &&
      (typeof description !== "string" || description.includes("\0"))
    ) {
      return "Informe uma descrição válida ou nula";
    }
    changes.description = description;
  }

  if ("dueDate" in input) {
    const { dueDate } = input;
    if (dueDate === null) {
      changes.dueDate = null;
    } else {
      if (
        typeof dueDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) ||
        dueDate.startsWith("0000")
      ) {
        return invalidDueDate;
      }
      const date = new Date(`${dueDate}T00:00:00.000Z`);
      if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dueDate) {
        return invalidDueDate;
      }
      changes.dueDate = date;
    }
  }

  if ("priority" in input) {
    const { priority } = input;
    if (priority !== "LOW" && priority !== "MEDIUM" && priority !== "HIGH") {
      return "Prioridade inválida";
    }
    changes.priority = priority;
  }

  if ("status" in input) {
    const status = typeof input.status === "string" ? input.status.trim() : "";
    if (!status || status.includes("\0")) {
      return "Status inválido";
    }
    changes.status = status;
  }

  return changes;
}

type ProjectParams = { projectId: string };
type TaskParams = ProjectParams & { taskId: string };

function invalidTask(response: Response, error: string) {
  return response.status(400).json({ code: "INVALID_TASK", error });
}

function projectNotFound(response: Response) {
  return response
    .status(404)
    .json({ code: "PROJECT_NOT_FOUND", error: "Projeto não encontrado" });
}

function taskNotFound(response: Response) {
  return response
    .status(404)
    .json({ code: "TASK_NOT_FOUND", error: "Tarefa não encontrada" });
}

export function createTaskRouter(taskStore: TaskStore) {
  const tasks = Router({ mergeParams: true });

  tasks.use<ProjectParams>((request, response, next) => {
    if (request.params.projectId.includes("\0")) return projectNotFound(response);
    next();
  });

  tasks.param("taskId", (_request, response, next, taskId: string) => {
    if (taskId.includes("\0")) return taskNotFound(response);
    next();
  });

  tasks.get<ProjectParams>("/", async (request, response) => {
    const list = await taskStore.list(
      response.locals.userId,
      request.params.projectId,
    );
    if (!list) return projectNotFound(response);
    return response.json({ tasks: list });
  });

  tasks.post<ProjectParams>("/", async (request, response) => {
    const changes = readTaskChanges(request.body);
    if (typeof changes === "string") return invalidTask(response, changes);
    if (!changes.title) return invalidTask(response, "Informe um título válido");

    const task = await taskStore.create(
      response.locals.userId,
      request.params.projectId,
      { ...changes, title: changes.title },
    );
    if (!task) return projectNotFound(response);
    return response.status(201).json({ task });
  });

  tasks.patch<TaskParams>("/:taskId", async (request, response) => {
    const changes = readTaskChanges(request.body);
    if (typeof changes === "string") return invalidTask(response, changes);

    const { projectId, taskId } = request.params;
    const task = await taskStore.update(
      response.locals.userId,
      projectId,
      taskId,
      changes,
    );
    if (!task) return taskNotFound(response);
    return response.json({ task });
  });

  tasks.delete<TaskParams>("/:taskId", async (request, response) => {
    const { projectId, taskId } = request.params;
    const deleted = await taskStore.delete(response.locals.userId, projectId, taskId);
    if (!deleted) return taskNotFound(response);
    return response.status(204).send();
  });

  return tasks;
}
