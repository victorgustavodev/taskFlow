import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Badge } from '@/components/reui/badge'

type User = {
  id: string
  name: string
  email: string
}

export function App() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [error, setError] = useState('')
  const [health, setHealth] = useState<'checking' | 'ready' | 'down'>('checking')

  useEffect(() => {
    fetch('/api/auth/me')
      .then(async (response) => {
        if (response.ok) setUser((await response.json()).user)
      })
      .finally(() => setLoading(false))

    fetch('/api/health')
      .then((response) => response.json().then((body) => setHealth(response.ok && body.database === 'up' ? 'ready' : 'down')))
      .catch(() => setHealth('down'))
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    const body = {
      name: String(form.get('name') ?? ''),
      email: String(form.get('email') ?? ''),
      password: String(form.get('password') ?? ''),
    }
    const response = await fetch(`/api/auth/${mode === 'register' ? 'register' : 'login'}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await response.json().catch(() => ({ error: 'Não foi possível concluir a operação' }))
    if (!response.ok) {
      setError(data.error ?? 'Não foi possível concluir a operação')
      return
    }
    setUser(data.user)
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    setUser(null)
  }

  if (loading) {
    return <main className="grid min-h-dvh place-items-center"><p className="text-muted-foreground">Carregando...</p></main>
  }

  if (!user) {
    return (
      <main className="grid min-h-dvh place-items-center px-6 py-12">
        <section className="w-full max-w-md rounded-3xl border border-border bg-white p-7 shadow-sm sm:p-9">
          <div className="mb-8">
            <div className="mb-5 flex size-11 items-center justify-center rounded-xl bg-[#182230] text-xl font-bold text-white">T</div>
            <h1 className="text-3xl font-semibold tracking-tight">TaskFlow</h1>
            <p className="mt-2 text-muted-foreground">
              {mode === 'login' ? 'Entre na sua conta para continuar.' : 'Crie sua conta para organizar os projetos.'}
            </p>
          </div>

          <form className="space-y-4" onSubmit={submit}>
            {mode === 'register' && (
              <label className="block text-sm font-medium">
                Nome
                <input name="name" autoComplete="name" required minLength={2} className="mt-2 w-full rounded-xl border border-border px-4 py-3 outline-none focus:border-[#718096] focus:ring-2 focus:ring-[#718096]/20" />
              </label>
            )}
            <label className="block text-sm font-medium">
              E-mail
              <input name="email" type="email" autoComplete="email" required className="mt-2 w-full rounded-xl border border-border px-4 py-3 outline-none focus:border-[#718096] focus:ring-2 focus:ring-[#718096]/20" />
            </label>
            <label className="block text-sm font-medium">
              Senha
              <input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 8 : 1} className="mt-2 w-full rounded-xl border border-border px-4 py-3 outline-none focus:border-[#718096] focus:ring-2 focus:ring-[#718096]/20" />
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button type="submit" className="w-full rounded-xl bg-[#182230] px-4 py-3 font-semibold text-white transition hover:bg-[#29384b]">
              {mode === 'login' ? 'Entrar' : 'Criar conta'}
            </button>
          </form>

          <button
            type="button"
            className="mt-5 w-full text-sm font-medium text-[#4b5b70] hover:text-[#182230]"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login')
              setError('')
            }}
          >
            {mode === 'login' ? 'Não tem conta? Criar conta' : 'Já tem conta? Entrar'}
          </button>
        </section>
      </main>
    )
  }

  return (
    <main className="min-h-dvh px-6 py-10 sm:px-10">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-[#182230] text-lg font-bold text-white">T</div>
            <span className="text-xl font-semibold">TaskFlow</span>
          </div>
          <button type="button" onClick={logout} className="rounded-lg border border-border bg-white px-4 py-2 text-sm font-medium hover:bg-[#f8fafc]">
            Sair
          </button>
        </header>

        <section className="mt-12 rounded-3xl border border-border bg-white p-8 shadow-sm sm:p-12">
          <p className="text-sm font-medium text-muted-foreground">Sessão ativa</p>
          <h1 className="mt-2 text-3xl font-semibold">Olá, {user.name}</h1>
          <p className="mt-2 text-muted-foreground">{user.email}</p>
          <div role="status" className="mt-8">
            <Badge variant="outline">
              {health === 'checking' ? 'Verificando conexão' : health === 'ready' ? 'API e banco conectados' : 'Banco de dados indisponível'}
            </Badge>
          </div>
        </section>
      </div>
    </main>
  )
}
