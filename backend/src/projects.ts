import type { Prisma, PrismaClient } from './generated/prisma/client.js'

const membershipSelect = {
  project: { select: { id: true, name: true, createdAt: true, updatedAt: true } },
  role: true,
} as const satisfies Prisma.ProjectMemberSelect

function toProject({ project, role }: Prisma.ProjectMemberGetPayload<{ select: typeof membershipSelect }>) {
  return { ...project, role }
}

export function createProjectStore(prisma: PrismaClient) {
  return {
    async create(userId: string, name: string) {
      const membership = await prisma.projectMember.create({
        data: {
          role: 'OWNER',
          user: { connect: { id: userId } },
          project: { create: { name } },
        },
        select: membershipSelect,
      })
      return toProject(membership)
    },

    async list(userId: string) {
      const memberships = await prisma.projectMember.findMany({
        where: { userId },
        orderBy: [{ project: { createdAt: 'desc' } }, { projectId: 'desc' }],
        select: membershipSelect,
      })
      return memberships.map(toProject)
    },

    async find(userId: string, projectId: string) {
      const membership = await prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId } },
        select: membershipSelect,
      })
      return membership ? toProject(membership) : null
    },
  }
}

export type ProjectStore = ReturnType<typeof createProjectStore>
