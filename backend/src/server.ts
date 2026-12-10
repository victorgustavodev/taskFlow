import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { createApp } from './app.js'
import { PrismaClient } from './generated/prisma/client.js'

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('Configure DATABASE_URL em backend/.env.')
}

const adapter = new PrismaPg({
  connectionString,
  connectionTimeoutMillis: 2000,
  query_timeout: 2000,
})
const prisma = new PrismaClient({ adapter })

const app = createApp(async () => {
  await prisma.$queryRaw`SELECT 1`
})

const host = process.env.HOST ?? '127.0.0.1'
const port = Number(process.env.PORT ?? 3000)

app.listen(port, host, (error) => {
  if (error) throw error
  console.log(`TaskFlow API em http://${host}:${port}`)
})
