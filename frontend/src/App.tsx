import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Badge } from "@/components/reui/badge";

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

type Task = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  priority: "LOW" | "MEDIUM" | "HIGH";
  status: "TODO" | "IN_PROGRESS" | "DONE";
  createdAt: string;
  updatedAt: string;
};

type TaskDraft = {
  title: string;
  description: string;
  dueDate: string;
  priority: Task["priority"];
  status: Task["status"];
};

type Page = "projects" | "project";

const projectRoleLabels = { OWNER: "Proprietário", MEMBER: "Membro" };
const taskPriorityLabels = {
  LOW: "Baixa",
  MEDIUM: "Média",
  HIGH: "Alta",
};
const taskStatusLabels = {
  TODO: "A fazer",
  IN_PROGRESS: "Em andamento",
  DONE: "Concluída",
};

function getProjectIdFromHash() {
  const match = window.location.hash.match(/^#\/projects\/([^/?]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function readApiError(response: Response) {
  const data = await response.json().catch(() => null);
  return data?.error ?? data?.message ?? "Não foi possível concluir a operação";
}

export function App() {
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
      <main className="grid min-h-dvh place-items-center px-6 py-12">
        <section className="w-full max-w-md rounded-3xl border border-border bg-white p-7 shadow-sm sm:p-9">
          <div className="mb-8">
            <div className="mb-5 flex size-11 items-center justify-center rounded-xl bg-[#182230] text-xl font-bold text-white">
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
                  className="mt-2 w-full rounded-xl border border-border px-4 py-3 outline-none focus:border-[#718096] focus:ring-2 focus:ring-[#718096]/20"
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
                className="mt-2 w-full rounded-xl border border-border px-4 py-3 outline-none focus:border-[#718096] focus:ring-2 focus:ring-[#718096]/20"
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
                className="mt-2 w-full rounded-xl border border-border px-4 py-3 outline-none focus:border-[#718096] focus:ring-2 focus:ring-[#718096]/20"
              />
            </label>
            {authError && (
              <p
                role="alert"
                className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {authError}
              </p>
            )}
            <button
              type="submit"
              className="w-full rounded-xl bg-[#182230] px-4 py-3 font-semibold text-white transition hover:bg-[#29384b]"
            >
              {mode === "login" ? "Entrar" : "Criar conta"}
            </button>
          </form>

          <button
            type="button"
            className="mt-5 w-full text-sm font-medium text-[#4b5b70] hover:text-[#182230]"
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

  return <AuthenticatedApp user={user} onLogout={logout} />;
}

function AuthenticatedApp({
  user,
  onLogout,
}: {
  user: User;
  onLogout: () => void;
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
    <main className="min-h-dvh bg-[#f4f5f7]">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-white px-5 lg:hidden">
        <button
          type="button"
          onClick={openProjects}
          className="flex items-center gap-2"
        >
          <div className="flex size-9 items-center justify-center rounded-lg bg-[#182230] text-sm font-bold text-white">
            T
          </div>
          <span className="font-semibold">TaskFlow</span>
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="rounded-lg border border-border px-3 py-2 text-sm font-medium"
        >
          Sair
        </button>
      </header>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-border bg-white lg:flex lg:flex-col">
        <div className="flex h-20 items-center gap-3 px-6">
          <div className="flex size-10 items-center justify-center rounded-xl bg-[#182230] text-lg font-bold text-white">
            T
          </div>
          <span className="text-xl font-semibold">TaskFlow</span>
        </div>
        <nav className="flex-1 px-3 py-4">
          <button
            type="button"
            onClick={openProjects}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium ${page === "projects" ? "bg-[#edf5ff] text-[#1d64b8]" : "text-[#4b5b70] hover:bg-[#f4f6f8]"}`}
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
        <div className="border-t border-border p-4">
          <div className="mb-3 flex items-center gap-3 px-1">
            <div className="flex size-9 items-center justify-center rounded-full bg-[#dde8f5] text-sm font-semibold text-[#31536f]">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-[#f8fafc]"
          >
            Sair
          </button>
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
          className="rounded-xl bg-[#182230] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#29384b]"
        >
          Novo projeto
        </button>
      </header>

      {loading ? (
        <div className="mt-8 grid min-h-64 place-items-center rounded-2xl border border-border bg-white">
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
            className="mt-4 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium"
          >
            Tentar novamente
          </button>
        </div>
      ) : projects.length === 0 ? (
        <section className="mt-8 grid min-h-[420px] place-items-center rounded-3xl border border-dashed border-[#cbd5e1] bg-white px-6 text-center">
          <div className="max-w-sm">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#edf5ff] text-2xl font-semibold text-[#2b65a8]">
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
              className="mt-6 rounded-xl bg-[#182230] px-5 py-3 text-sm font-semibold text-white"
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
              className="group rounded-2xl border border-border bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#b8c5d3] hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex size-11 items-center justify-center rounded-xl bg-[#edf5ff] text-lg font-bold text-[#2b65a8]">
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
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl sm:p-7"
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
                className="grid size-9 place-items-center rounded-lg text-xl text-muted-foreground hover:bg-[#f1f4f7] disabled:opacity-50"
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
                  className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-[#f8fafc] disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[#182230] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#29384b] disabled:opacity-50"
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

        const tasksResponse = await fetch(
          `/api/projects/${encodeURIComponent(projectId)}/tasks`,
        );
        if (!tasksResponse.ok) {
          setTasksError(await readApiError(tasksResponse));
        } else {
          const { tasks }: { tasks: Task[] } = await tasksResponse.json();
          if (active) setTasks(tasks);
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

  function openCreateTask() {
    setEditingTaskId(null);
    setTaskDraft({
      title: "",
      description: "",
      dueDate: "",
      priority: "MEDIUM",
      status: "TODO",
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
    <div className="mx-auto min-h-dvh max-w-6xl px-5 py-6 sm:px-8 lg:px-10">
      <header className="flex min-h-16 items-center gap-4 border-b border-border/80">
        <button
          type="button"
          onClick={onBack}
          className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-white text-lg hover:bg-[#f8fafc]"
          aria-label="Voltar para projetos"
        >
          ←
        </button>
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Projeto
          </p>
          <h1 className="truncate text-xl font-semibold">
            {loading
              ? "Carregando..."
              : (project?.name ?? "Projeto indisponível")}
          </h1>
        </div>
      </header>

      {loading ? (
        <div className="mt-8 grid min-h-64 place-items-center rounded-2xl border border-border bg-white">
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
            className="mt-4 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium"
          >
            Voltar aos projetos
          </button>
        </div>
      ) : project ? (
        <section className="mt-8">
          <div className="rounded-3xl border border-border bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-start gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#edf5ff] text-xl font-bold text-[#2b65a8]">
                {project.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-2xl font-semibold">{project.name}</h2>
                  <Badge variant="outline" size="sm">
                    {projectRoleLabels[project.role]}
                  </Badge>
                </div>
              </div>
            </div>
          </div>

          <section
            className="mt-5 rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6"
            aria-labelledby="project-tasks-title"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Atividades
                </p>
                <h2
                  id="project-tasks-title"
                  className="mt-1 text-xl font-semibold"
                >
                  Tarefas
                </h2>
              </div>
              <button
                type="button"
                onClick={openCreateTask}
                className="rounded-xl bg-[#182230] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#29384b]"
              >
                Nova tarefa
              </button>
            </div>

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
                  className="mt-3 rounded-lg border border-red-200 bg-white px-3 py-2 font-medium"
                >
                  Tentar novamente
                </button>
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
                    onClick={openCreateTask}
                    className="mt-4 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-[#f8fafc]"
                  >
                    Criar tarefa
                  </button>
                </div>
              </div>
            ) : (
              <ul className="mt-6 grid gap-3 md:grid-cols-2" aria-label="Lista de tarefas">
                {tasks.map((task) => (
                  <li
                    key={task.id}
                    className="rounded-2xl border border-border p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-base font-semibold">{task.title}</h3>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => openEditTask(task)}
                          className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-[#f8fafc]"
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
                      <Badge variant="outline" size="sm">
                        Prioridade: {taskPriorityLabels[task.priority]}
                      </Badge>
                      <Badge variant="outline" size="sm">
                        {taskStatusLabels[task.status]}
                      </Badge>
                      {task.dueDate && (
                        <Badge variant="outline" size="sm">
                          Prazo:{" "}
                          {new Intl.DateTimeFormat("pt-BR", {
                            dateStyle: "short",
                            timeZone: "UTC",
                          }).format(new Date(`${task.dueDate}T00:00:00.000Z`))}
                        </Badge>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            className="mt-5 rounded-3xl border border-border bg-white p-5 shadow-sm sm:p-6"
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
                    className="rounded-xl bg-[#182230] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#29384b] disabled:opacity-50"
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
                  className="mt-3 rounded-lg border border-red-200 bg-white px-3 py-2 font-medium"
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
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#dde8f5] text-sm font-semibold text-[#31536f]">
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
                className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl sm:p-7"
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
                    className="grid size-9 place-items-center rounded-lg text-xl text-muted-foreground hover:bg-[#f1f4f7] disabled:opacity-50"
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
                        className="mt-2 w-full rounded-xl border border-border bg-white px-4 py-3 outline-none focus:border-[#718096] focus:ring-2 focus:ring-[#718096]/20"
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
                      className="mt-2 w-full rounded-xl border border-border bg-white px-4 py-3 outline-none focus:border-[#718096] focus:ring-2 focus:ring-[#718096]/20"
                    >
                      <option value="TODO">A fazer</option>
                      <option value="IN_PROGRESS">Em andamento</option>
                      <option value="DONE">Concluída</option>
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
                      className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-[#f8fafc] disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={savingTask}
                      className="rounded-xl bg-[#182230] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#29384b] disabled:opacity-50"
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
                className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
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
                    className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-[#f8fafc] disabled:opacity-50"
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
