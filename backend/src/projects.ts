import type { Prisma, PrismaClient } from "./generated/prisma/client.js";
import { createColumnStore, DEFAULT_KANBAN_COLUMNS } from "./columns.js";
import { createTaskStore } from "./tasks.js";

const membershipSelect = {
  project: {
    select: { id: true, name: true, createdAt: true, updatedAt: true },
  },
  role: true,
} as const satisfies Prisma.ProjectMemberSelect;

const memberUserSelect = {
  id: true,
  name: true,
  email: true,
} as const satisfies Prisma.UserSelect;
const memberSelect = {
  user: { select: memberUserSelect },
  role: true,
} as const satisfies Prisma.ProjectMemberSelect;

function toMember({
  user,
  role,
}: Prisma.ProjectMemberGetPayload<{ select: typeof memberSelect }>) {
  return { ...user, role };
}

function toProject({
  project,
  role,
}: Prisma.ProjectMemberGetPayload<{ select: typeof membershipSelect }>) {
  return { ...project, role };
}

export function createProjectStore(prisma: PrismaClient) {
  return {
    tasks: createTaskStore(prisma),
    columns: createColumnStore(prisma),

    async create(userId: string, name: string) {
      const membership = await prisma.projectMember.create({
        data: {
          role: "OWNER",
          user: { connect: { id: userId } },
          project: {
            create: {
              name,
              columns: {
                create: DEFAULT_KANBAN_COLUMNS.map((col) => ({
                  key: col.key,
                  title: col.title,
                  position: col.position,
                  color: col.color,
                })),
              },
            },
          },
        },
        select: membershipSelect,
      });
      return toProject(membership);
    },

    async list(userId: string) {
      const memberships = await prisma.projectMember.findMany({
        where: { userId },
        orderBy: [{ project: { createdAt: "desc" } }, { projectId: "desc" }],
        select: membershipSelect,
      });
      return memberships.map(toProject);
    },

    async find(userId: string, projectId: string) {
      const membership = await prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId } },
        select: membershipSelect,
      });
      return membership ? toProject(membership) : null;
    },

    async listMembers(userId: string, projectId: string) {
      const project = await prisma.project.findFirst({
        where: { id: projectId, members: { some: { userId } } },
        select: {
          members: {
            select: memberSelect,
            orderBy: [
              { role: "asc" },
              { user: { name: "asc" } },
              { userId: "asc" },
            ],
          },
        },
      });
      return project ? project.members.map(toMember) : null;
    },

    async addMember(ownerId: string, projectId: string, email: string) {
      return prisma.$transaction(async (tx) => {
        const requester = await tx.projectMember.findUnique({
          where: { projectId_userId: { projectId, userId: ownerId } },
          select: { role: true },
        });
        if (!requester) return { status: "projectNotFound" } as const;
        if (requester.role !== "OWNER")
          return { status: "ownerRequired" } as const;

        const user = await tx.user.findUnique({
          where: { email },
          select: memberUserSelect,
        });
        if (!user) return { status: "userNotFound" } as const;

        const { count } = await tx.projectMember.createMany({
          data: { projectId, userId: user.id, role: "MEMBER" },
          skipDuplicates: true,
        });
        if (count === 0) return { status: "alreadyMember" } as const;

        return {
          status: "created",
          member: toMember({ user, role: "MEMBER" }),
        } as const;
      });
    },

    async removeMember(ownerId: string, projectId: string, memberUserId: string) {
      return prisma.$transaction(async (tx) => {
        const requester = await tx.projectMember.findUnique({
          where: { projectId_userId: { projectId, userId: ownerId } },
          select: { role: true },
        });
        if (!requester) return { status: "projectNotFound" } as const;
        if (requester.role !== "OWNER")
          return { status: "ownerRequired" } as const;
        if (memberUserId === ownerId)
          return { status: "cannotRemoveOwner" } as const;

        const { count } = await tx.projectMember.deleteMany({
          where: { projectId, userId: memberUserId, role: "MEMBER" },
        });
        if (count === 0) return { status: "memberNotFound" } as const;

        return { status: "removed" } as const;
      });
    },
  };
}

export type ProjectStore = ReturnType<typeof createProjectStore>;
