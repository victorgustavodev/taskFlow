import express from 'express'
import bcrypt from 'bcryptjs'
import { randomBytes, createHash } from 'node:crypto'

export type AuthUser = {
  id: string
  name: string
  email: string
  passwordHash: string
}

export type AuthSession = {
  tokenHash: string
  expiresAt: Date
  user: AuthUser
}

export type AuthStore = {
  findUserByEmail(email: string): Promise<AuthUser | null>
  createUser(name: string, email: string, passwordHash: string): Promise<AuthUser>
  createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<void>
  findSessionByTokenHash(tokenHash: string): Promise<AuthSession | null>
  deleteSessionByTokenHash(tokenHash: string): Promise<void>
}

const COOKIE_NAME = 'taskflow_session'
const SESSION_DAYS = 7

function normalizeEmail(email: string) {
  return email.trim().toLower().replace(/\s+/g, '')
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

function readCookie(request: express.Request) {
  const cookies = request.headers.cookie
  if (!cookies) return null
  const prefix = `${COOKIE_NAME}=`
  const part = cookies.split(';').map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(prefix))
  if (!part) return null
  return decodeURIComponent(part.slice(prefix.length))
}

function setSessionCookie(response: express.Response, token: string, expiresAt: Date) {
  const secure = process.env.NODE_ENV === 'production'
  response.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_DAYS * 24 * 60 * 60}${secure ? '; Secure' : ''}`,
  )
  void expiresAt
}

function clearSessionCookie(response: express.Response) {
  const secure = process.env.NODE_ENV === 'production'
  response.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`,
  )
}

async function requireSession(request: express.Request, response: express.Response, authStore?: AuthStore) {
  if (!authStore) {
    response.status(503).json({ error: 'Serviço de autenticação indisponível' })
    return null
  }
  const token = readCookie(request)
  if (!token) {
    response.status(401).json({ error: 'Sessão necessária' })
    return null
  }
  const session = await authStore.findSessionByTokenHash(hashToken(token))
  if (!session || session.expiresAt <= new Date()) {
    response.status(401).json({ error: 'Sessão inválida ou expirada' })
    return null
  }
  return session
}

export function createApp(checkDatabase: () => Promise<void>, authStore?: AuthStore) {
  const app = express()

  app.disable('x-powered-by')
  app.use(express.json())
  app.set('trust proxy', 1)

  app.get('/api/health', async (_request, response) => {
    response.set('Cache-Control', 'no-store')

    try {
      await checkDatabase()
      response.status(200).json({ status: 'ok', database: 'up' })
    } catch {
      response.status(503).json({ status: 'unavailable', database: 'down' })
    }
  })

  app.post('/api/auth/register', async (request, response) => {
    if (!authStore) return response.status(503).json({ error: 'Serviço de autenticação indisponível' })

    const name = typeof request.body?.name === 'string' ? request.body.name.trim() : ''
    const email = typeof request.body?.email === 'string' ? normalizeEmail(request.body.email) : ''
    const password = typeof request.body?.password === 'string' ? request.body.password : ''

    if (name.length < 2) return response.status(400).json({ error: 'Informe seu nome' })
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return response.status(400).json({ error: 'E-mail inválido' })
    if (password.length < 8) return response.status(400).json({ error: 'A senha deve ter pelo menos 8 caracteres' })

    try {
      if (await authStore.findUserByEmail(email)) {
        return response.status(409).json({ error: 'Este e-mail já está cadastrado' })
      }
      const passwordHash = await bcrypt.hash(password, 12)
      const user = await authStore.createUser(name, email, passwordHash)
      const token = randomBytes(32).toString('hex')
      const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000)
      await authStore.createSession(user.id, hashToken(token), expiresAt)
      setSessionCookie(response, token, expiresAt)
      return response.status(201).json({ user: { id: user.id, name: user.name, email: user.email } })
    } catch {
      return response.status(500).json({ error: 'Não foi possível criar a conta' })
    }
  })

  app.post('/api/auth/login', async (request, response) => {
    if (!authStore) return response.status(503).json({ error: 'Serviço de autenticação indisponível' })
    const email = typeof request.body?.email === 'string' ? normalizeEmail(request.body.email) : ''
    const password = typeof request.body?.password === 'string' ? request.body.password : ''

    try {
      const user = await authStore.findUserByEmail(email)
      if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        return response.status(401).json({ error: 'E-mail ou senha inválidos' })
      }

      const token = randomBytes(32).toString('hex')
      const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000)
      await authStore.createSession(user.id, hashToken(token), expiresAt)
      setSessionCookie(response, token, expiresAt)
      return response.json({ user: { id: user.id, name: user.name, email: user.email } })
    } catch {
      return response.status(500).json({ error: 'Não foi possível entrar' })
    }
  })

  app.get('/api/auth/me', async (request, response) => {
    const session = await requireSession(request, response, authStore)
    if (!session) return
    return response.json({ user: { id: session.user.id, name: session.user.name, email: session.user.email } })
  })

  app.post('/api/auth/logout', async (request, response) => {
    const token = readCookie(request)
    if (token && authStore) await authStore.deleteSessionByTokenHash(hashToken(token))
    clearSessionCookie(response)
    return response.status(204).send()
  })

  return app
}
