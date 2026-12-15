import { randomBytes } from "node:crypto";
import { Prisma, type PrismaClient } from "./generated/prisma/client.js";

export type ColumnColor =
  | "secondary"
  | "info"
  | "success"
  | "warning"
  | "destructive";

export const DEFAULT_KANBAN_COLUMNS: Array<{
  key: string;
  title: string;
  position: number;
  color: ColumnColor;
}> = [
  { key: "TODO", title: "A fazer", position: 0, color: "secondary" },
  { key: "IN_PROGRESS", title: "Em andamento", position: 1, color: "info" },
  { key: "DONE", title: "Concluída", position: 2, color: "success" },
];

function projectAccess(userId: string, projectId: string) {
  return { id: projectId, members: { some: { userId } } };
}

function isRecordNotFound(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2025"
  );
}

export function createColumnStore(prisma: PrismaClient) {
  async function ensureDefaults(tx: Prisma.TransactionClient, projectId: string) {
    const count = await tx.kanbanColumn.count({ where: { projectId } });
    if (count === 0) {
      await tx.kanbanColumn.createMany({
        data: DEFAULT_KANBAN_COLUMNS.map((col) => ({
          projectId,
          key: col.key,
          title: col.title,
          position: col.position,
          color: col.color,
        })),
        skipDuplicates: true,
      });
    }
  }

  return {
    async list(userId: string, projectId: string) {
      return prisma.$transaction(async (tx) => {
        const project = await tx.project.findFirst({
          where: projectAccess(userId, projectId),
          select: { id: true },
        });
        if (!project) return null;

        await ensureDefaults(tx, projectId);
        return tx.kanbanColumn.findMany({
          where: { projectId },
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        });
      });
    },

    async create(
      userId: string,
      projectId: string,
      data: { title: string; color: ColumnColor },
    ) {
      return prisma.$transaction(async (tx) => {
        const project = await tx.project.findFirst({
          where: projectAccess(userId, projectId),
          select: { id: true },
        });
        if (!project) return null;

        await ensureDefaults(tx, projectId);
        const last = await tx.kanbanColumn.findFirst({
          where: { projectId },
          orderBy: [{ position: "desc" }],
          select: { position: true },
        });

        const key = `col_${randomBytes(4).toString("hex")}`;
        return tx.kanbanColumn.create({
          data: {
            projectId,
            key,
            title: data.title,
            position: (last?.position ?? -1) + 1,
            color: data.color,
          },
        });
      });
    },

    async update(
      userId: string,
      projectId: string,
      columnId: string,
      data: { title?: string; color?: ColumnColor },
    ) {
      try {
        return await prisma.kanbanColumn.update({
          where: {
            id: columnId,
            project: projectAccess(userId, projectId),
          },
          data,
        });
      } catch (error) {
        if (isRecordNotFound(error)) return null;
        throw error;
      }
    },

    async delete(userId: string, projectId: string, columnId: string) {
      return prisma.$transaction(async (tx) => {
        const project = await tx.project.findFirst({
          where: projectAccess(userId, projectId),
          select: { id: true },
        });
        if (!project) return { status: "notFound" } as const;

        const columns = await tx.kanbanColumn.findMany({
          where: { projectId },
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        });

        const target = columns.find((col) => col.id === columnId);
        if (!target) return { status: "notFound" } as const;
        if (columns.length <= 1) return { status: "lastColumn" } as const;

        const remaining = columns.filter((col) => col.id !== columnId);
        const fallback =
          remaining.find((col) => col.key === "TODO") ?? remaining[0];

        await tx.task.updateMany({
          where: { projectId, status: target.key },
          data: { status: fallback.key },
        });

        await tx.kanbanColumn.delete({ where: { id: columnId } });
        return { status: "deleted", fallbackKey: fallback.key } as const;
      });
    },
  };
}

export type ColumnStore = ReturnType<typeof createColumnStore>;
