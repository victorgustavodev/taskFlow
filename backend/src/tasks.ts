import { Prisma, type PrismaClient, type Task } from "./generated/prisma/client.js";

export type TaskChanges = {
  title?: string;
  description?: string | null;
  dueDate?: Date | null;
  priority?: Task["priority"];
  status?: Task["status"];
};

type NewTask = TaskChanges & { title: string };

function serializeTask(task: Task) {
  return { ...task, dueDate: task.dueDate?.toISOString().slice(0, 10) ?? null };
}

function projectAccess(userId: string, projectId: string) {
  return { id: projectId, members: { some: { userId } } };
}

function taskAccess(userId: string, projectId: string, taskId: string) {
  return { id: taskId, project: projectAccess(userId, projectId) };
}

function isRecordNotFound(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025"
  );
}

export function createTaskStore(prisma: PrismaClient) {
  return {
    async list(userId: string, projectId: string) {
      const project = await prisma.project.findUnique({
        where: projectAccess(userId, projectId),
        select: {
          tasks: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
        },
      });
      return project ? project.tasks.map(serializeTask) : null;
    },

    async create(userId: string, projectId: string, data: NewTask) {
      try {
        const task = await prisma.task.create({
          data: { ...data, project: { connect: projectAccess(userId, projectId) } },
        });
        return serializeTask(task);
      } catch (error) {
        if (isRecordNotFound(error)) return null;
        throw error;
      }
    },

    async update(
      userId: string,
      projectId: string,
      taskId: string,
      data: TaskChanges,
    ) {
      try {
        const task = await prisma.task.update({
          where: taskAccess(userId, projectId, taskId),
          data,
        });
        return serializeTask(task);
      } catch (error) {
        if (isRecordNotFound(error)) return null;
        throw error;
      }
    },

    async delete(userId: string, projectId: string, taskId: string) {
      const { count } = await prisma.task.deleteMany({
        where: taskAccess(userId, projectId, taskId),
      });
      return count === 1;
    },
  };
}

export type TaskStore = ReturnType<typeof createTaskStore>;
