import { useState, type FormEvent, type ReactNode } from "react";
import {
  Eye,
  EyeOff,
  KanbanSquare,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
  Users,
} from "lucide-react";

type AuthMode = "login" | "register";

export function AuthScreen({
  mode,
  authError,
  submitting = false,
  onModeChange,
  onSubmit,
  themeToggle,
}: {
  mode: AuthMode;
  authError: string;
  submitting?: boolean;
  onModeChange: (nextMode: AuthMode) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  themeToggle: ReactNode;
}) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <main className="relative grid min-h-dvh bg-background lg:grid-cols-2">
      <div className="absolute top-5 right-5 z-20">{themeToggle}</div>

      {/* Painel esquerdo — apresentação do TaskFlow */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-gradient-to-br from-[#0f172a] via-[#172554] to-[#1e3a8a] p-12 text-white lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-blue-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 size-96 rounded-full bg-sky-400/10 blur-3xl"
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-white/15 text-xl font-bold backdrop-blur-xs">
            T
          </div>
          <span className="text-2xl font-semibold tracking-tight">
            TaskFlow
          </span>
        </div>

        <div className="relative z-10 my-auto max-w-md space-y-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-200">
              Gestão ágil de projetos
            </p>
            <h2 className="mt-3 text-4xl leading-tight font-semibold tracking-tight">
              Organize tarefas, prazos e equipes em um só lugar.
            </h2>
            <p className="mt-4 text-sm leading-6 text-blue-100/85">
              Acompanhe o fluxo do seu time em quadros Kanban personalizáveis,
              defina prioridades e mantenha todos alinhados.
            </p>
          </div>

          <ul className="space-y-4 text-sm text-blue-50/90">
            <li className="flex items-start gap-3">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-white/10">
                <KanbanSquare className="size-4 text-sky-300" aria-hidden="true" />
              </span>
              <div>
                <p className="font-medium text-white">Quadro Kanban dinâmico</p>
                <p className="text-xs text-blue-100/75">
                  Crie colunas personalizadas e mova cartões com fluidez.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-white/10">
                <Users className="size-4 text-sky-300" aria-hidden="true" />
              </span>
              <div>
                <p className="font-medium text-white">Colaboração por projeto</p>
                <p className="text-xs text-blue-100/75">
                  Adicione membros pelo e-mail com controle de acesso.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-white/10">
                <ShieldCheck className="size-4 text-sky-300" aria-hidden="true" />
              </span>
              <div>
                <p className="font-medium text-white">Sessão segura</p>
                <p className="text-xs text-blue-100/75">
                  Autenticação protegida com cookies HttpOnly e HTTPS.
                </p>
              </div>
            </li>
          </ul>
        </div>

        <p className="relative z-10 text-xs text-blue-200/70">
          TaskFlow • Gerenciador de tarefas
        </p>
      </aside>

      {/* Painel direito — formulário de login / cadastro */}
      <section className="grid place-items-center px-6 py-12">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-7 shadow-sm sm:p-9">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
              T
            </div>
            <span className="text-xl font-semibold tracking-tight">
              TaskFlow
            </span>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {mode === "login" ? "Bem-vindo de volta" : "Criar sua conta"}
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {mode === "login"
                ? "Entre com seu e-mail e senha para acessar seus projetos."
                : "Preencha os dados abaixo para começar no TaskFlow."}
            </p>
          </div>

          <div
            className="mb-6 grid grid-cols-2 rounded-xl border border-border bg-muted p-1"
            role="tablist"
            aria-label="Modo de autenticação"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => onModeChange("login")}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                mode === "login"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => onModeChange("register")}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                mode === "register"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Criar conta
            </button>
          </div>

          <form className="space-y-4" onSubmit={onSubmit} aria-busy={submitting}>
            {mode === "register" && (
              <label className="block text-sm font-medium">
                Nome
                <div className="relative mt-2">
                  <UserIcon
                    className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    name="name"
                    autoComplete="name"
                    required
                    minLength={2}
                    disabled={submitting}
                    placeholder="Seu nome completo"
                    className="w-full rounded-xl border border-border bg-background py-3 pr-4 pl-10 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
                  />
                </div>
              </label>
            )}

            <label className="block text-sm font-medium">
              E-mail
              <div className="relative mt-2">
                <Mail
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={submitting}
                  placeholder="voce@exemplo.com"
                  className="w-full rounded-xl border border-border bg-background py-3 pr-4 pl-10 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
                />
              </div>
            </label>

            <label className="block text-sm font-medium">
              Senha
              <div className="relative mt-2">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  required
                  minLength={mode === "register" ? 8 : 1}
                  disabled={submitting}
                  placeholder={
                    mode === "register" ? "Mínimo de 8 caracteres" : "••••••••"
                  }
                  className="w-full rounded-xl border border-border bg-background py-3 pr-11 pl-10 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </label>

            {authError && (
              <p
                role="alert"
                className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
              >
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-xs transition hover:bg-primary/90 disabled:opacity-60"
            >
              {submitting
                ? mode === "login"
                  ? "Entrando…"
                  : "Criando conta…"
                : mode === "login"
                  ? "Entrar"
                  : "Criar conta"}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
