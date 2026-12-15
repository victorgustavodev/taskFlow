import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowLeft,
  Calendar,
  KanbanSquare,
  List,
  LogOut,
  Moon,
  Plus,
  Search,
  Sun,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/reui/badge";
import type { KanbanCommitMeta } from "@/components/reui/kanban";
import {
  DEFAULT_COLUMNS,
  PriorityBadge,
  TaskKanbanBoard,
  formatTaskDueDate,
  groupTasksByColumns,
  type ColumnColor,
  type KanbanColumnDef,
  type TaskColumns,
  type TaskItem,
  type TaskPriority,
  type TaskStatus,
} from "@/components/TaskKanbanBoard";

type User = {
  id: string;
  name: string;
  email: string;
};

type Project = {
  id: string;
  name: string;
  createdAt: string;
  role: "OWNER" | "MEMBER";
};

type Member = {
  id: string;
  name: string;
  email: string;
  role: "OWNER" | "MEMBER";
};

type Task = TaskItem;

type TaskDraft = {
  title: string;
  description: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
};

type Page = "projects" | "project";

const projectRoleLabels = { OWNER: "Proprietário", MEMBER: "Membro" };

function getProjectIdFromHash() {
  const match = window.location.hash.match(/^#\/projects\/([^/?]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function readApiError(response: Response) {
  const data = await response.json().catch(() => null);
  return data?.error ?? data?.message ?? "Não foi possível concluir a operação";
}

function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light",
  );

  function toggleTheme() {
    setTheme((current) => {
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      try {
        localStorage.setItem("taskflow_theme", next);
      } catch {
        // Ignora erro de armazenamento privado
      }
      return next;
    });
  }

  return { theme, toggleTheme };
}

function ThemeToggleButton({
  theme,
  onToggle,
  showLabel = false,
}: {
  theme: "light" | "dark";
  onToggle: () => void;
  showLabel?: boolean;
}) {
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? "Ativar modo claro" : "Ativar modo escuro"}
      title={isDark ? "Ativar modo claro" : "Ativar modo escuro"}
      className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition hover:bg-muted"
    >
      {isDark ? (
        <Sun className="size-4 text-amber-400" aria-hidden="true" />
      ) : (
        <Moon className="size-4 text-muted-foreground" aria-hidden="true" />
      )}
      {showLabel && <span>{isDark ? "Modo claro" : "Modo escuro"}</span>}
    </button>
  );
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (response) => {
        if (response.ok) setUser((await response.json()).user);
      })
      .finally(() => setLoadingUser(false));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");
    const form = new FormData(event.currentTarget);
    const body = {
      name: String(form.get("name") ?? ""),
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    };
    const response = await fetch(
      `/api/auth/${mode === "register" ? "register" : "login"}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    const data = await response
      .json()
      .catch(() => ({ error: "Não foi possível concluir a operação" }));
    if (!response.ok) {
      setAuthError(data.error ?? "Não foi possível concluir a operação");
      return;
    }
    setUser(data.user);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.hash = "";
    setUser(null);
  }

  if (loadingUser) {
    return (
      <main className="grid min-h-dvh place-items-center">
        <p className="text-muted-foreground">Carregando...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="relative grid min-h-dvh place-items-center bg-background px-6 py-12">
        <div className="absolute top-5 right-5">
          <ThemeToggleButton theme={theme} onToggle={toggleTheme} />
        </div>
        <section className="w-full max-w-md rounded-3xl border border-border bg-card p-7 shadow-sm sm:p-9">
          <div className="mb-8">
            <div className="mb-5 flex size-11 items-center justify-center rounded-xl bg-primary text-xl font-bold text-primary-foreground">
              T
            </div>
            <h1 className="text-3xl font-semibold tracking-tight">TaskFlow</h1>
            <p className="mt-2 text-muted-foreground">
              {mode === "login"
                ? "Entre na sua conta para continuar."
                : "Crie sua conta para organizar os projetos."}
            </p>
          </div>

          <form className="space-y-4" onSubmit={submit}>
            {mode === "register" && (
              <label className="block text-sm font-medium">
                Nome
                <input
                  name="name"
                  autoComplete="name"
                  required
                  minLength={2}
                  className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </label>
            )}
            <label className="block text-sm font-medium">
              E-mail
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <label className="block text-sm font-medium">
              Senha
              <input
                name="password"
                type="password"
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                required
                minLength={mode === "register" ? 8 : 1}
                className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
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
              className="w-full rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground transition hover:bg-primary/90"
            >
              {mode === "login" ? "Entrar" : "Criar conta"}
            </button>
          </form>

          <button
            type="button"
            className="mt-5 w-full text-sm font-medium text-muted-foreground hover:text-foreground"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setAuthError("");
            }}
          >
            {mode === "login"
              ? "Não tem conta? Criar conta"
              : "Já tem conta? Entrar"}
          </button>
        </section>
      </main>
    );
  }

  return (
    <AuthenticatedApp
      user={user}
      onLogout={logout}
      theme={theme}
      onToggleTheme={toggleTheme}
    />
  );
}

function AuthenticatedApp({
  user,
  onLogout,
  theme,
  onToggleTheme,
}: {
  user: User;
  onLogout: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}) {
  const [page, setPage] = useState<Page>(
    getProjectIdFromHash() ? "project" : "projects",
  );
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    getProjectIdFromHash(),
  );

  useEffect(() => {
    function syncRoute() {
      const projectId = getProjectIdFromHash();
      setSelectedProjectId(projectId);
      setPage(projectId ? "project" : "projects");
    }
    window.addEventListener("hashchange", syncRoute);
    return () => window.removeEventListener("hashchange", syncRoute);
  }, []);

  function openProjects() {
    window.location.hash = "/projects";
  }

  function openProject(projectId: string) {
    window.location.hash = `/projects/${encodeURIComponent(projectId)}`;
  }

  return (
    <main className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-card px-5 lg:hidden">
        <button
          type="button"
          onClick={openProjects}
          className="flex items-center gap-2"
        >
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
            T
          </div>
          <span className="font-semibold">TaskFlow</span>
        </button>
        <div className="flex items-center gap-2">
          <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
          <button
            type="button"
            onClick={onLogout}
            className="rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
          >
            Sair
          </button>
        </div>
      </header>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-border bg-card lg:flex lg:flex-col">
        <div className="flex h-20 items-center gap-3 px-6">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
            T
          </div>
          <span className="text-xl font-semibold">TaskFlow</span>
        </div>
        <nav className="flex-1 px-3 py-4">
          <button
            type="button"
            onClick={openProjects}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium ${page === "projects" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
          >
            <span
              aria-hidden="true"
              className="grid size-5 grid-cols-2 gap-0.5"
            >
              <span className="rounded-sm border border-current" />
              <span className="rounded-sm border border-current" />
              <span className="rounded-sm border border-current" />
              <span className="rounded-sm border border-current" />
            </span>
            Projetos
          </button>
        </nav>
        <div className="space-y-3 border-t border-border p-4">
          <div className="flex items-center gap-3 px-1">
            <div className="flex size-9 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} showLabel />
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
            >
              <LogOut className="size-4 text-muted-foreground" aria-hidden="true" />
              Sair
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        {page === "project" && selectedProjectId ? (
          <ProjectPage
            key={selectedProjectId}
            projectId={selectedProjectId}
            onBack={openProjects}
          />
        ) : (
          <ProjectsPage onOpenProject={openProject} />
        )}
      </div>
    </main>
  );
}

function ProjectsPage({
  onOpenProject,
}: {
  onOpenProject: (id: string) => void;
}) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createError, setCreateError] = useState("");
  const [draftName, setDraftName] = useState("");
  const submissionPending = useRef(false);

  useEffect(() => {
    let active = true;

    async function loadProjects() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/projects");
        if (response.status === 401) {
          window.location.reload();
          return;
        }
        if (!response.ok) throw new Error(await readApiError(response));
        const { projects }: { projects: Project[] } = await response.json();
        if (active) setProjects(projects);
      } catch (reason) {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Não foi possível carregar os projetos",
          );
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadProjects();
    return () => {
      active = false;
    };
  }, []);

  async function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submissionPending.current) return;

    setCreateError("");
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    setDraftName(name);
    if (!name || Array.from(name).length > 120) {
      setCreateError("Informe um nome de projeto com 1 a 120 caracteres");
      return;
    }

    submissionPending.current = true;
    setSubmitting(true);
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });

      if (!response.ok) throw new Error(await readApiError(response));
      const { project }: { project: Project } = await response.json();
      setProjects((current) => [project, ...current]);
      setCreating(false);
      setDraftName("");
      onOpenProject(project.id);
    } catch (reason) {
      setCreateError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível criar o projeto",
      );
    } finally {
      submissionPending.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto min-h-dvh max-w-6xl px-5 py-6 sm:px-8 lg:px-10">
      <header className="flex min-h-16 items-center justify-between border-b border-border/80">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Workspace
          </p>
          <h1 className="mt-1 text-2xl font-semibold">Projetos</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setCreateError("");
            setCreating(true);
          }}
          className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary/90"
        >
          Novo projeto
        </button>
      </header>

      {loading ? (
        <div className="mt-8 grid min-h-64 place-items-center rounded-2xl border border-border bg-card">
          <p className="text-sm text-muted-foreground">
            Carregando projetos...
          </p>
        </div>
      ) : error ? (
        <div
          className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700"
          role="alert"
        >
          <p className="font-semibold">Não foi possível carregar os projetos</p>
          <p className="mt-1 text-sm">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg border border-red-200 bg-card px-3 py-2 text-sm font-medium"
          >
            Tentar novamente
          </button>
        </div>
      ) : projects.length === 0 ? (
        <section className="mt-8 grid min-h-[420px] place-items-center rounded-3xl border border-dashed border-[#cbd5e1] bg-card px-6 text-center">
          <div className="max-w-sm">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/15 text-2xl font-semibold text-primary">
              P
            </div>
            <h2 className="mt-5 text-xl font-semibold">
              Crie seu primeiro projeto
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Organize tarefas, prioridades e prazos em um quadro compartilhado.
            </p>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="mt-6 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white"
            >
              Criar projeto
            </button>
          </div>
        </section>
      ) : (
        <section
          className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          aria-label="Lista de projetos"
        >
          {projects.map((project) => (
            <button
              key={project.id}
              type="button"
              onClick={() => onOpenProject(project.id)}
              className="group rounded-2xl border border-border bg-card p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#b8c5d3] hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex size-11 items-center justify-center rounded-xl bg-primary/15 text-lg font-bold text-primary">
                  {project.name.charAt(0).toUpperCase()}
                </div>
                <Badge variant="outline" size="sm">
                  {projectRoleLabels[project.role]}
                </Badge>
              </div>
              <h2 className="mt-5 truncate text-lg font-semibold">
                {project.name}
              </h2>
              <p className="mt-5 text-xs text-muted-foreground">
                Criado em{" "}
                {new Intl.DateTimeFormat("pt-BR", {
                  dateStyle: "short",
                }).format(new Date(project.createdAt))}
              </p>
            </button>
          ))}
        </section>
      )}

      {creating && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#182230]/35 px-4"
          role="presentation"
          onMouseDown={(event) => {
            if (!submitting && event.target === event.currentTarget)
              setCreating(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-project-title"
            className="w-full max-w-lg rounded-2xl bg-card p-6 shadow-xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Novo projeto
                </p>
                <h2
                  id="create-project-title"
                  className="mt-1 text-2xl font-semibold"
                >
                  Criar projeto
                </h2>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setCreating(false)}
                aria-label="Fechar"
                className="grid size-9 place-items-center rounded-lg text-xl text-muted-foreground hover:bg-muted disabled:opacity-50"
              >
                ×
              </button>
            </div>
            <form
              className="mt-6 space-y-4"
              onSubmit={createProject}
              aria-busy={submitting}
            >
              <label className="block text-sm font-medium">
                Nome do projeto
                <input
                  name="name"
                  required
                  disabled={submitting}
                  defaultValue={draftName}
                  placeholder="Ex.: Lançamento do produto"
                  className="mt-2 w-full rounded-xl border border-border px-4 py-3 outline-none focus:border-[#718096] focus:ring-2 focus:ring-[#718096]/20"
                />
              </label>
              {createError && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {createError}
                </p>
              )}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setCreating(false)}
                  className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
                >
                  {submitting ? "Criando projeto…" : "Criar projeto"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function ProjectPage({
  projectId,
  onBack,
}: {
  projectId: string;
  onBack: () => void;
}) {
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [membersError, setMembersError] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [addingMember, setAddingMember] = useState(false);
  const [memberError, setMemberError] = useState("");
  const [memberSuccess, setMemberSuccess] = useState("");
  const memberSubmissionPending = useRef(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [columnDefs, setColumnDefs] =
    useState<KanbanColumnDef[]>(DEFAULT_COLUMNS);
  const [boardColumns, setBoardColumns] = useState<TaskColumns>(() =>
    groupTasksByColumns([], DEFAULT_COLUMNS),
  );
  const [columnModalOpen, setColumnModalOpen] = useState(false);
  const [columnTitle, setColumnTitle] = useState("");
  const [columnColor, setColumnColor] = useState<ColumnColor>("secondary");
  const [savingColumn, setSavingColumn] = useState(false);
  const [columnSaveError, setColumnSaveError] = useState("");
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "ALL">(
    "ALL",
  );
  const [boardMoveError, setBoardMoveError] = useState("");
  const [movingTaskId, setMovingTaskId] = useState<string | null>(null);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [tasksError, setTasksError] = useState("");
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskDraft, setTaskDraft] = useState<TaskDraft>({
    title: "",
    description: "",
    dueDate: "",
    priority: "MEDIUM",
    status: "TODO",
  });
  const [savingTask, setSavingTask] = useState(false);
  const [taskSaveError, setTaskSaveError] = useState("");
  const [deleteTaskTarget, setDeleteTaskTarget] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState(false);
  const [taskDeleteError, setTaskDeleteError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProject() {
      setLoading(true);
      setError("");
      setLoadingMembers(true);
      setMembersError("");
      setLoadingTasks(true);
      setTasksError("");
      try {
        const response = await fetch(
          `/api/projects/${encodeURIComponent(projectId)}`,
        );
        if (response.status === 404) {
          throw new Error(
            "Projeto não encontrado ou você não tem acesso a ele",
          );
        }
        if (!response.ok) throw new Error(await readApiError(response));
        const { project }: { project: Project } = await response.json();
        if (!active) return;
        setProject(project);

        const membersResponse = await fetch(
          `/api/projects/${encodeURIComponent(projectId)}/members`,
        );
        if (!membersResponse.ok) {
          setMembersError(await readApiError(membersResponse));
        } else {
          const { members }: { members: Member[] } =
            await membersResponse.json();
          if (active) setMembers(members);
        }

        const [columnsResponse, tasksResponse] = await Promise.all([
          fetch(`/api/projects/${encodeURIComponent(projectId)}/columns`),
          fetch(`/api/projects/${encodeURIComponent(projectId)}/tasks`),
        ]);

        let nextColumns = DEFAULT_COLUMNS;
        if (columnsResponse.ok) {
          const { columns }: { columns: KanbanColumnDef[] } =
            await columnsResponse.json();
          if (columns.length > 0) nextColumns = columns;
        }
        if (active) setColumnDefs(nextColumns);

        if (!tasksResponse.ok) {
          setTasksError(await readApiError(tasksResponse));
        } else {
          const { tasks }: { tasks: Task[] } = await tasksResponse.json();
          if (active) {
            setTasks(tasks);
            setBoardColumns(groupTasksByColumns(tasks, nextColumns));
          }
        }
      } catch (reason) {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Não foi possível carregar o projeto",
          );
      } finally {
        if (active) {
          setLoading(false);
          setLoadingMembers(false);
          setLoadingTasks(false);
        }
      }
    }

    void loadProject();
    return () => {
      active = false;
    };
  }, [projectId]);

  async function reloadMembers() {
    setLoadingMembers(true);
    setMembersError("");
    try {
      const response = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}/members`,
      );
      if (!response.ok) throw new Error(await readApiError(response));
      const { members }: { members: Member[] } = await response.json();
      setMembers(members);
    } catch (reason) {
      setMembersError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível carregar os membros",
      );
    } finally {
      setLoadingMembers(false);
    }
  }

  async function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (memberSubmissionPending.current) return;

    setMemberError("");
    setMemberSuccess("");
    const email = memberEmail.trim().toLowerCase();
    if (!email) {
      setMemberError("Informe o e-mail da pessoa");
      return;
    }

    memberSubmissionPending.current = true;
    setAddingMember(true);
    try {
      const response = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}/members`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        if (data?.code === "USER_NOT_FOUND") {
          throw new Error(
            "Esta pessoa ainda não possui uma conta cadastrada. Peça que ela crie sua conta no TaskFlow.",
          );
        }
        throw new Error(
          data?.error ?? data?.message ?? "Não foi possível adicionar o membro",
        );
      }

      setMemberEmail("");
      setMemberSuccess(`${data.member.name} foi adicionada ao projeto.`);
      await reloadMembers();
    } catch (reason) {
      setMemberError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível adicionar o membro",
      );
    } finally {
      memberSubmissionPending.current = false;
      setAddingMember(false);
    }
  }

  async function reloadTasks() {
    setLoadingTasks(true);
    setTasksError("");
    try {
      const response = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}/tasks`,
      );
      if (!response.ok) throw new Error(await readApiError(response));
      const { tasks }: { tasks: Task[] } = await response.json();
      setTasks(tasks);
      setBoardColumns(groupTasksByColumns(tasks, columnDefs));
    } catch (reason) {
      setTasksError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível carregar as tarefas",
      );
    } finally {
      setLoadingTasks(false);
    }
  }

  const matchesTaskFilter = useCallback(
    (task: Task): boolean => {
      if (priorityFilter !== "ALL" && task.priority !== priorityFilter) {
        return false;
      }
      const query = searchQuery.trim().toLowerCase();
      if (!query) return true;
      return (
        task.title.toLowerCase().includes(query) ||
        (task.description ?? "").toLowerCase().includes(query)
      );
    },
    [priorityFilter, searchQuery],
  );

  const isFiltered =
    priorityFilter !== "ALL" || searchQuery.trim().length > 0;

  const visibleColumns = useMemo<TaskColumns>(() => {
    if (!isFiltered) return boardColumns;
    const filtered: TaskColumns = {};
    for (const col of columnDefs) {
      filtered[col.key] = (boardColumns[col.key] ?? []).filter(
        matchesTaskFilter,
      );
    }
    return filtered;
  }, [boardColumns, columnDefs, isFiltered, matchesTaskFilter]);

  function mergeFilteredBoard(
    current: TaskColumns,
    nextVisible: TaskColumns,
  ): TaskColumns {
    const merged: TaskColumns = {};
    for (const col of columnDefs) {
      merged[col.key] = [
        ...(nextVisible[col.key] ?? []),
        ...(current[col.key] ?? []).filter((task) => !matchesTaskFilter(task)),
      ];
    }
    return merged;
  }

  function handleKanbanColumnsChange(nextVisible: TaskColumns) {
    if (!isFiltered) {
      setBoardColumns(nextVisible);
      return;
    }
    setBoardColumns((current) => mergeFilteredBoard(current, nextVisible));
  }

  async function handleKanbanCommit(
    nextVisible: TaskColumns,
    meta: KanbanCommitMeta<Task>,
  ) {
    if (meta.kind !== "item") return;

    const movedTaskId = String(meta.event.active.id);
    const previousStatus = meta.activeContainer as TaskStatus;
    const targetStatus = meta.overContainer as TaskStatus;

    if (
      !columnDefs.some((col) => col.key === targetStatus) ||
      previousStatus === targetStatus
    ) {
      return;
    }

    setBoardMoveError("");
    setMovingTaskId(movedTaskId);

    const applyStatusToColumn = (list: Task[]) =>
      list.map((task) =>
        task.id === movedTaskId ? { ...task, status: targetStatus } : task,
      );

    setBoardColumns((current) => {
      const merged = isFiltered
        ? mergeFilteredBoard(current, nextVisible)
        : nextVisible;

      return {
        ...merged,
        [targetStatus]: applyStatusToColumn(merged[targetStatus] ?? []),
      };
    });

    try {
      const response = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(movedTaskId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: targetStatus }),
        },
      );
      if (!response.ok) throw new Error(await readApiError(response));
      const { task: confirmedTask }: { task: Task } = await response.json();

      setTasks((currentTasks) => {
        const nextTasks = currentTasks.map((task) =>
          task.id === confirmedTask.id ? confirmedTask : task,
        );
        setBoardColumns(groupTasksByColumns(nextTasks, columnDefs));
        return nextTasks;
      });
    } catch (reason) {
      setBoardColumns(groupTasksByColumns(tasks, columnDefs));
      setBoardMoveError(
        reason instanceof Error
          ? `Não foi possível mover a tarefa: ${reason.message}. O quadro foi restaurado.`
          : "Não foi possível mover a tarefa. O quadro foi restaurado.",
      );
    } finally {
      setMovingTaskId(null);
    }
  }

  function openCreateColumn() {
    setColumnTitle("");
    setColumnColor("secondary");
    setColumnSaveError("");
    setColumnModalOpen(true);
  }

  async function saveColumn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setColumnSaveError("");
    const title = columnTitle.trim();
    if (!title || Array.from(title).length > 60) {
      setColumnSaveError("Informe um nome de coluna com 1 a 60 caracteres");
      return;
    }

    setSavingColumn(true);
    try {
      const response = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}/columns`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, color: columnColor }),
        },
      );
      if (!response.ok) throw new Error(await readApiError(response));
      const { column }: { column: KanbanColumnDef } = await response.json();

      setColumnDefs((current) => [...current, column]);
      setBoardColumns((current) => ({ ...current, [column.key]: [] }));
      setColumnModalOpen(false);
    } catch (reason) {
      setColumnSaveError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível criar a coluna",
      );
    } finally {
      setSavingColumn(false);
    }
  }

  async function deleteColumn(column: KanbanColumnDef) {
    setBoardMoveError("");
    try {
      const response = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}/columns/${encodeURIComponent(column.id)}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error(await readApiError(response));
      const { fallbackKey }: { fallbackKey: string } = await response.json();

      const nextDefs = columnDefs.filter((item) => item.id !== column.id);
      const nextTasks = tasks.map((task) =>
        task.status === column.key ? { ...task, status: fallbackKey } : task,
      );
      setColumnDefs(nextDefs);
      setTasks(nextTasks);
      setBoardColumns(groupTasksByColumns(nextTasks, nextDefs));
    } catch (reason) {
      setBoardMoveError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível remover a coluna",
      );
    }
  }

  function openCreateTask(initialStatus: TaskStatus = "TODO") {
    setEditingTaskId(null);
    setTaskDraft({
      title: "",
      description: "",
      dueDate: "",
      priority: "MEDIUM",
      status: initialStatus,
    });
    setTaskSaveError("");
    setTaskModalOpen(true);
  }

  function openEditTask(task: Task) {
    setEditingTaskId(task.id);
    setTaskDraft({
      title: task.title,
      description: task.description ?? "",
      dueDate: task.dueDate ?? "",
      priority: task.priority,
      status: task.status,
    });
    setTaskSaveError("");
    setTaskModalOpen(true);
  }

  async function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTaskSaveError("");
    const title = taskDraft.title.trim();
    if (!title || Array.from(title).length > 200) {
      setTaskSaveError("Informe um título de tarefa válido");
      return;
    }

    setSavingTask(true);
    try {
      const body = {
        title,
        description: taskDraft.description.trim() || null,
        dueDate: taskDraft.dueDate || null,
        priority: taskDraft.priority,
        status: taskDraft.status,
      };
      const response = await fetch(
        editingTaskId
          ? `/api/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(editingTaskId)}`
          : `/api/projects/${encodeURIComponent(projectId)}/tasks`,
        {
          method: editingTaskId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) throw new Error(await readApiError(response));

      await reloadTasks();
      setTaskModalOpen(false);
    } catch (reason) {
      setTaskSaveError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível salvar a tarefa",
      );
    } finally {
      setSavingTask(false);
    }
  }

  async function deleteTask() {
    if (!deleteTaskTarget) return;
    setDeletingTask(true);
    setTaskDeleteError("");
    try {
      const response = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(deleteTaskTarget.id)}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error(await readApiError(response));

      setDeleteTaskTarget(null);
      await reloadTasks();
    } catch (reason) {
      setTaskDeleteError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível excluir a tarefa",
      );
    } finally {
      setDeletingTask(false);
    }
  }

  return (
    <div className="mx-auto min-h-dvh max-w-7xl px-5 py-6 sm:px-8 lg:px-10">
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-4 border-b border-border/80 pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-muted-foreground transition hover:bg-muted hover:text-foreground"
            aria-label="Voltar para projetos"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </button>
          {project && (
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-base font-bold text-primary">
              {project.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-semibold">
                {loading
                  ? "Carregando..."
                  : (project?.name ?? "Projeto indisponível")}
              </h1>
              {project && (
                <Badge variant="outline" size="sm">
                  {projectRoleLabels[project.role]}
                </Badge>
              )}
            </div>
            {project && (
              <p className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
                <span>
                  {tasks.length}{" "}
                  {tasks.length === 1 ? "tarefa" : "tarefas"}
                </span>
                <span aria-hidden="true">•</span>
                <span className="inline-flex items-center gap-1">
                  <Users className="size-3.5" aria-hidden="true" />
                  {members.length}{" "}
                  {members.length === 1 ? "membro" : "membros"}
                </span>
              </p>
            )}
          </div>
        </div>

        {project && (
          <button
            type="button"
            onClick={() => openCreateTask("TODO")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-xs transition hover:bg-primary/90"
          >
            <Plus className="size-4" aria-hidden="true" />
            Nova tarefa
          </button>
        )}
      </header>

      {loading ? (
        <div className="mt-8 grid min-h-64 place-items-center rounded-2xl border border-border bg-card">
          <p className="text-sm text-muted-foreground">Carregando projeto...</p>
        </div>
      ) : error ? (
        <div
          className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700"
          role="alert"
        >
          <p className="font-semibold">Projeto inacessível</p>
          <p className="mt-1 text-sm">{error}</p>
          <button
            type="button"
            onClick={onBack}
            className="mt-4 rounded-lg border border-red-200 bg-card px-3 py-2 text-sm font-medium"
          >
            Voltar aos projetos
          </button>
        </div>
      ) : project ? (
        <section className="mt-6 space-y-5">
          <section
            className="rounded-3xl border border-border bg-card p-5 shadow-xs sm:p-6"
            aria-labelledby="project-tasks-title"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  id="project-tasks-title"
                  className="text-lg font-semibold"
                >
                  Quadro de tarefas
                </h2>
                <p className="text-xs text-muted-foreground">
                  Arraste os cartões entre colunas ou edite pelo formulário.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Buscar tarefas..."
                    aria-label="Buscar tarefas"
                    className="w-44 rounded-xl border border-border bg-card py-2 pr-3 pl-9 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:w-56"
                  />
                </div>

                <select
                  aria-label="Filtrar por prioridade"
                  value={priorityFilter}
                  onChange={(event) =>
                    setPriorityFilter(
                      event.target.value as TaskPriority | "ALL",
                    )
                  }
                  className="rounded-xl border border-border bg-card px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                >
                  <option value="ALL">Todas prioridades</option>
                  <option value="HIGH">Alta</option>
                  <option value="MEDIUM">Média</option>
                  <option value="LOW">Baixa</option>
                </select>

                <div
                  className="inline-flex rounded-xl border border-border bg-background p-1"
                  role="group"
                  aria-label="Modo de visualização"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode("kanban")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      viewMode === "kanban"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <KanbanSquare className="size-3.5" aria-hidden="true" />
                    Kanban
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      viewMode === "list"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <List className="size-3.5" aria-hidden="true" />
                    Lista
                  </button>
                </div>
              </div>
            </div>

            {boardMoveError && (
              <div
                role="alert"
                className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                <p>{boardMoveError}</p>
                <button
                  type="button"
                  onClick={() => setBoardMoveError("")}
                  aria-label="Fechar aviso"
                  className="rounded-md p-1 hover:bg-red-100"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {loadingTasks ? (
              <p className="mt-6 text-sm text-muted-foreground">
                Carregando tarefas...
              </p>
            ) : tasksError ? (
              <div
                className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                role="alert"
              >
                <p>{tasksError}</p>
                <button
                  type="button"
                  onClick={reloadTasks}
                  className="mt-3 rounded-lg border border-red-200 bg-card px-3 py-2 font-medium"
                >
                  Tentar novamente
                </button>
              </div>
            ) : viewMode === "kanban" ? (
              <div className="mt-5">
                <TaskKanbanBoard
                  columnDefs={columnDefs}
                  columns={visibleColumns}
                  onColumnsChange={handleKanbanColumnsChange}
                  onCommitMove={handleKanbanCommit}
                  onCreateInColumn={(status) => openCreateTask(status)}
                  onCreateColumn={openCreateColumn}
                  onDeleteColumn={deleteColumn}
                  onEditTask={openEditTask}
                  onDeleteTask={(task) => {
                    setTaskDeleteError("");
                    setDeleteTaskTarget(task);
                  }}
                  disabled={movingTaskId !== null}
                />
              </div>
            ) : tasks.length === 0 ? (
              <div className="mt-6 grid min-h-48 place-items-center rounded-2xl border border-dashed border-[#cbd5e1] px-6 text-center">
                <div>
                  <p className="font-semibold">Nenhuma tarefa criada</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Crie a primeira tarefa deste projeto.
                  </p>
                  <button
                    type="button"
                    onClick={() => openCreateTask("TODO")}
                    className="mt-4 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted"
                  >
                    Criar tarefa
                  </button>
                </div>
              </div>
            ) : (
              <ul
                className="mt-5 grid gap-3 md:grid-cols-2"
                aria-label="Lista de tarefas"
              >
                {tasks.filter(matchesTaskFilter).map((task) => (
                  <li
                    key={task.id}
                    className="rounded-2xl border border-border p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-base font-semibold">{task.title}</h3>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => openEditTask(task)}
                          className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-muted"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTaskDeleteError("");
                            setDeleteTaskTarget(task);
                          }}
                          className="rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          Excluir
                        </button>
                      </div>
                    </div>
                    {task.description && (
                      <p className="mt-3 text-sm leading-6 text-muted-foreground">
                        {task.description}
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <PriorityBadge priority={task.priority} />
                      <Badge variant="outline" size="sm">
                        {columnDefs.find((col) => col.key === task.status)
                          ?.title ?? task.status}
                      </Badge>
                      {task.dueDate && (
                        <Badge variant="outline" size="sm">
                          <Calendar className="size-3" aria-hidden="true" />
                          {formatTaskDueDate(task.dueDate)}
                        </Badge>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            className="mt-5 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6"
            aria-labelledby="project-members-title"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Equipe
                </p>
                <h2
                  id="project-members-title"
                  className="mt-1 text-xl font-semibold"
                >
                  Membros do projeto
                </h2>
              </div>
              {project.role === "OWNER" && (
                <form
                  className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row"
                  onSubmit={addMember}
                  aria-busy={addingMember}
                >
                  <label className="sr-only" htmlFor="member-email">
                    E-mail do membro
                  </label>
                  <input
                    id="member-email"
                    type="email"
                    value={memberEmail}
                    onChange={(event) => setMemberEmail(event.target.value)}
                    disabled={addingMember}
                    placeholder="E-mail da pessoa"
                    required
                    className="min-w-0 rounded-xl border border-border px-4 py-2.5 text-sm outline-none focus:border-[#718096] focus:ring-2 focus:ring-[#718096]/20 sm:w-64"
                  />
                  <button
                    type="submit"
                    disabled={addingMember}
                    className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
                  >
                    {addingMember ? "Adicionando…" : "Adicionar membro"}
                  </button>
                </form>
              )}
            </div>

            {project.role === "OWNER" && (
              <div className="mt-4">
                {memberError && (
                  <p
                    role="alert"
                    className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {memberError}
                  </p>
                )}
                {memberSuccess && (
                  <p
                    role="status"
                    className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
                  >
                    {memberSuccess}
                  </p>
                )}
              </div>
            )}

            {loadingMembers ? (
              <p className="mt-6 text-sm text-muted-foreground">
                Carregando membros...
              </p>
            ) : membersError ? (
              <div
                className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                role="alert"
              >
                <p>{membersError}</p>
                <button
                  type="button"
                  onClick={reloadMembers}
                  className="mt-3 rounded-lg border border-red-200 bg-card px-3 py-2 font-medium"
                >
                  Tentar novamente
                </button>
              </div>
            ) : members.length === 0 ? (
              <p className="mt-6 rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">
                Nenhum membro encontrado.
              </p>
            ) : (
              <ul className="mt-6 divide-y divide-border" aria-label="Membros">
                {members.map((member) => (
                  <li key={member.id} className="flex items-center gap-3 py-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
                      {member.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {member.name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {member.email}
                      </p>
                    </div>
                    <Badge variant="outline" size="sm">
                      {projectRoleLabels[member.role]}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {taskModalOpen && (
            <div
              className="fixed inset-0 z-50 grid place-items-center bg-[#182230]/35 px-4"
              role="presentation"
              onMouseDown={(event) => {
                if (!savingTask && event.target === event.currentTarget)
                  setTaskModalOpen(false);
              }}
            >
              <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="task-form-title"
                className="w-full max-w-lg rounded-2xl bg-card p-6 shadow-xl sm:p-7"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                      {editingTaskId ? "Editar tarefa" : "Nova tarefa"}
                    </p>
                    <h2
                      id="task-form-title"
                      className="mt-1 text-2xl font-semibold"
                    >
                      {editingTaskId ? "Atualizar tarefa" : "Criar tarefa"}
                    </h2>
                  </div>
                  <button
                    type="button"
                    disabled={savingTask}
                    onClick={() => setTaskModalOpen(false)}
                    aria-label="Fechar"
                    className="grid size-9 place-items-center rounded-lg text-xl text-muted-foreground hover:bg-muted disabled:opacity-50"
                  >
                    ×
                  </button>
                </div>

                <form
                  className="mt-6 space-y-4"
                  onSubmit={saveTask}
                  aria-busy={savingTask}
                >
                  <label className="block text-sm font-medium">
                    Título
                    <input
                      required
                      disabled={savingTask}
                      value={taskDraft.title}
                      onChange={(event) =>
                        setTaskDraft((draft) => ({
                          ...draft,
                          title: event.target.value,
                        }))
                      }
                      placeholder="Ex.: Revisar proposta"
                      className="mt-2 w-full rounded-xl border border-border px-4 py-3 outline-none focus:border-[#718096] focus:ring-2 focus:ring-[#718096]/20"
                    />
                  </label>
                  <label className="block text-sm font-medium">
                    Descrição
                    <textarea
                      rows={3}
                      disabled={savingTask}
                      value={taskDraft.description}
                      onChange={(event) =>
                        setTaskDraft((draft) => ({
                          ...draft,
                          description: event.target.value,
                        }))
                      }
                      placeholder="Detalhes opcionais"
                      className="mt-2 w-full resize-y rounded-xl border border-border px-4 py-3 outline-none focus:border-[#718096] focus:ring-2 focus:ring-[#718096]/20"
                    />
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-medium">
                      Prazo
                      <input
                        type="date"
                        disabled={savingTask}
                        value={taskDraft.dueDate}
                        onChange={(event) =>
                          setTaskDraft((draft) => ({
                            ...draft,
                            dueDate: event.target.value,
                          }))
                        }
                        className="mt-2 w-full rounded-xl border border-border px-4 py-3 outline-none focus:border-[#718096] focus:ring-2 focus:ring-[#718096]/20"
                      />
                    </label>
                    <label className="block text-sm font-medium">
                      Prioridade
                      <select
                        disabled={savingTask}
                        value={taskDraft.priority}
                        onChange={(event) =>
                          setTaskDraft((draft) => ({
                            ...draft,
                            priority: event.target.value as Task["priority"],
                          }))
                        }
                        className="mt-2 w-full rounded-xl border border-border bg-card px-4 py-3 outline-none focus:border-[#718096] focus:ring-2 focus:ring-[#718096]/20"
                      >
                        <option value="LOW">Baixa</option>
                        <option value="MEDIUM">Média</option>
                        <option value="HIGH">Alta</option>
                      </select>
                    </label>
                  </div>
                  <label className="block text-sm font-medium">
                    Status
                    <select
                      disabled={savingTask}
                      value={taskDraft.status}
                      onChange={(event) =>
                        setTaskDraft((draft) => ({
                          ...draft,
                          status: event.target.value as Task["status"],
                        }))
                      }
                      className="mt-2 w-full rounded-xl border border-border bg-card px-4 py-3 outline-none focus:border-[#718096] focus:ring-2 focus:ring-[#718096]/20"
                    >
                      {columnDefs.map((col) => (
                        <option key={col.key} value={col.key}>
                          {col.title}
                        </option>
                      ))}
                    </select>
                  </label>

                  {taskSaveError && (
                    <p
                      role="alert"
                      className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
                    >
                      {taskSaveError}
                    </p>
                  )}
                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      disabled={savingTask}
                      onClick={() => setTaskModalOpen(false)}
                      className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={savingTask}
                      className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
                    >
                      {savingTask
                        ? "Salvando…"
                        : editingTaskId
                          ? "Salvar alterações"
                          : "Criar tarefa"}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}

          {columnModalOpen && (
            <div
              className="fixed inset-0 z-50 grid place-items-center bg-[#182230]/35 px-4"
              role="presentation"
              onMouseDown={(event) => {
                if (!savingColumn && event.target === event.currentTarget)
                  setColumnModalOpen(false);
              }}
            >
              <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="column-form-title"
                className="w-full max-w-md rounded-2xl bg-card p-6 shadow-xl"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                      Quadro Kanban
                    </p>
                    <h2
                      id="column-form-title"
                      className="mt-1 text-xl font-semibold"
                    >
                      Nova coluna
                    </h2>
                  </div>
                  <button
                    type="button"
                    disabled={savingColumn}
                    onClick={() => setColumnModalOpen(false)}
                    aria-label="Fechar"
                    className="grid size-9 place-items-center rounded-lg text-xl text-muted-foreground hover:bg-muted disabled:opacity-50"
                  >
                    ×
                  </button>
                </div>

                <form
                  className="mt-5 space-y-4"
                  onSubmit={saveColumn}
                  aria-busy={savingColumn}
                >
                  <label className="block text-sm font-medium">
                    Nome da coluna
                    <input
                      required
                      maxLength={60}
                      disabled={savingColumn}
                      value={columnTitle}
                      onChange={(event) => setColumnTitle(event.target.value)}
                      placeholder="Ex.: Em revisão"
                      className="mt-2 w-full rounded-xl border border-border px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                  </label>

                  <label className="block text-sm font-medium">
                    Cor da etiqueta
                    <select
                      disabled={savingColumn}
                      value={columnColor}
                      onChange={(event) =>
                        setColumnColor(event.target.value as ColumnColor)
                      }
                      className="mt-2 w-full rounded-xl border border-border bg-card px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                    >
                      <option value="secondary">Cinza</option>
                      <option value="info">Azul</option>
                      <option value="success">Verde</option>
                      <option value="warning">Laranja</option>
                      <option value="destructive">Vermelho</option>
                    </select>
                  </label>

                  {columnSaveError && (
                    <p
                      role="alert"
                      className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
                    >
                      {columnSaveError}
                    </p>
                  )}

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      disabled={savingColumn}
                      onClick={() => setColumnModalOpen(false)}
                      className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={savingColumn}
                      className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                    >
                      {savingColumn ? "Criando…" : "Criar coluna"}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}

          {deleteTaskTarget && (
            <div
              className="fixed inset-0 z-50 grid place-items-center bg-[#182230]/35 px-4"
              role="presentation"
              onMouseDown={(event) => {
                if (!deletingTask && event.target === event.currentTarget)
                  setDeleteTaskTarget(null);
              }}
            >
              <section
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="delete-task-title"
                className="w-full max-w-md rounded-2xl bg-card p-6 shadow-xl"
              >
                <h2 id="delete-task-title" className="text-xl font-semibold">
                  Excluir tarefa?
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  "{deleteTaskTarget.title}" será excluída permanentemente.
                </p>
                {taskDeleteError && (
                  <p
                    role="alert"
                    className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {taskDeleteError}
                  </p>
                )}
                <div className="mt-6 flex justify-end gap-3">
                  <button
                    type="button"
                    disabled={deletingTask}
                    onClick={() => setDeleteTaskTarget(null)}
                    className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={deletingTask}
                    onClick={deleteTask}
                    className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                  >
                    {deletingTask ? "Excluindo…" : "Excluir"}
                  </button>
                </div>
              </section>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
