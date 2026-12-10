import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { createApp } from "./app.js";
import { PrismaClient } from "./generated/prisma/client.js";
import { createProjectStore } from "./projects.js";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("Configure DATABASE_URL em backend/.env.");
}

const adapter = new PrismaPg({
  connectionString,
  connectionTimeoutMillis: 2000,
  query_timeout: 2000,
});
const prisma = new PrismaClient({ adapter });

const authStore = {
  findUserByEmail: (email: string) =>
    prisma.user.findUnique({ where: { email } }),
  createUser: (name: string, email: string, passwordHash: string) =>
    prisma.user.create({ data: { name, email, passwordHash } }),
  createSession: (userId: string, tokenHash: string, expiresAt: Date) =>
    prisma.session
      .create({ data: { userId, tokenHash, expiresAt } })
      .then(() => undefined),
  findSessionByTokenHash: (tokenHash: string) =>
    prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    }),
  deleteSessionByTokenHash: (tokenHash: string) =>
    prisma.session.deleteMany({ where: { tokenHash } }).then(() => undefined),
};

const app = createApp(
  async () => {
    await prisma.$queryRaw`SELECT 1`;
  },
  authStore,
  createProjectStore(prisma),
);

const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? 3000);

app.listen(port, host, (error) => {
  if (error) throw error;
  console.log(`TaskFlow API em http://${host}:${port}`);
});
