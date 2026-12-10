import { useEffect, useState } from 'react'
import { Badge } from '@/components/reui/badge'

const healthLabels = {
  checking: 'Verificando conexão',
  ready: 'API e banco conectados',
  databaseDown: 'Banco de dados indisponível',
  apiDown: 'API indisponível',
}

type HealthState = keyof typeof healthLabels

async function fetchHealth(signal: AbortSignal): Promise<HealthState> {
  const response = await fetch('/api/health', { signal })
  const health = await response.json()

  if (response.ok && health.status === 'ok' && health.database === 'up') return 'ready'
  if (response.status === 503 && health.database === 'down') return 'databaseDown'
  return 'apiDown'
}

export function App() {
  const [health, setHealth] = useState<HealthState>('checking')

  useEffect(() => {
    const controller = new AbortController()

    fetchHealth(controller.signal).then(setHealth).catch(() => {
      if (!controller.signal.aborted) setHealth('apiDown')
    })

    return () => controller.abort()
  }, [])

  return (
    <main className="mx-auto grid min-h-dvh max-w-3xl content-center px-6 py-16">
      <section className="rounded-3xl border border-border bg-white p-8 shadow-sm sm:p-12">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">TaskFlow</h1>
        <p className="mt-3 text-lg text-muted-foreground">Gerenciador de tarefas</p>
        <div role="status" className="mt-8">
          <Badge variant="outline">{healthLabels[health]}</Badge>
        </div>
      </section>
    </main>
  )
}
