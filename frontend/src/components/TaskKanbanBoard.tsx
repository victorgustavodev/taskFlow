import {
  Calendar,
  GripVertical,
  Pencil,
  Plus,
  Signal,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/reui/badge";
import {
  Kanban,
  KanbanBoard,
  KanbanColumn,
  KanbanColumnContent,
  KanbanItem,
  KanbanItemHandle,
  KanbanOverlay,
  type KanbanCommitMeta,
} from "@/components/reui/kanban";

export type TaskPriority = "LOW" | "MEDIUM" | "HIGH";
export type TaskStatus = string;

export type ColumnColor =
  | "secondary"
  | "info"
  | "success"
  | "warning"
  | "destructive";

export type KanbanColumnDef = {
  id: string;
  key: string;
  title: string;
  position: number;
  color: ColumnColor;
};

export type TaskItem = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
};

export type TaskColumns = Record<string, TaskItem[]>;

export const DEFAULT_COLUMNS: KanbanColumnDef[] = [
  { id: "default-todo", key: "TODO", title: "A fazer", position: 0, color: "secondary" },
  {
    id: "default-in-progress",
    key: "IN_PROGRESS",
    title: "Em andamento",
    position: 1,
    color: "info",
  },
  { id: "default-done", key: "DONE", title: "Concluída", position: 2, color: "success" },
];

export const taskPriorityLabels: Record<TaskPriority, string> = {
  LOW: "Baixa",
  MEDIUM: "Média",
  HIGH: "Alta",
};

const columnBadgeVariant: Record<
  ColumnColor,
  "secondary" | "info-light" | "success-light" | "warning-light" | "destructive-light"
> = {
  secondary: "secondary",
  info: "info-light",
  success: "success-light",
  warning: "warning-light",
  destructive: "destructive-light",
};

const priorityBadgeVariant: Record<
  TaskPriority,
  "info-light" | "warning-light" | "destructive-light"
> = {
  LOW: "info-light",
  MEDIUM: "warning-light",
  HIGH: "destructive-light",
};

export function groupTasksByColumns(
  tasks: TaskItem[],
  columnDefs: KanbanColumnDef[],
): TaskColumns {
  const columns: TaskColumns = {};
  for (const col of columnDefs) {
    columns[col.key] = [];
  }
  const fallbackKey = columnDefs[0]?.key;
  for (const task of tasks) {
    if (task.status in columns) {
      columns[task.status].push(task);
    } else if (fallbackKey) {
      columns[fallbackKey].push(task);
    }
  }
  return columns;
}

export function formatTaskDueDate(dueDate: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeZone: "UTC",
  }).format(new Date(`${dueDate}T00:00:00.000Z`));
}

function isTaskOverdue(task: TaskItem): boolean {
  if (!task.dueDate || task.status === "DONE") return false;
  const todayUtc = new Date().toISOString().slice(0, 10);
  return task.dueDate < todayUtc;
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  return (
    <Badge variant={priorityBadgeVariant[priority]} size="sm">
      <Signal className="size-3" aria-hidden="true" />
      {taskPriorityLabels[priority]}
    </Badge>
  );
}

function TaskKanbanCard({
  task,
  isOverlay = false,
  onEdit,
  onDelete,
}: {
  task: TaskItem;
  isOverlay?: boolean;
  onEdit?: (task: TaskItem) => void;
  onDelete?: (task: TaskItem) => void;
}) {
  const overdue = isTaskOverdue(task);

  return (
    <div
      className={`rounded-xl border border-border bg-card p-3.5 shadow-xs transition ${
        isOverlay
          ? "rotate-1 shadow-lg ring-2 ring-primary/20"
          : "hover:border-[#b8c5d3] hover:shadow-sm dark:hover:border-slate-600"
      }`}
    >
      <div className="flex items-start gap-2">
        <KanbanItemHandle
          className="mt-0.5 shrink-0 rounded p-0.5 text-muted-foreground/70 hover:bg-muted hover:text-foreground"
          aria-label={`Arrastar tarefa ${task.title}`}
        >
          <GripVertical className="size-4" aria-hidden="true" />
        </KanbanItemHandle>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm leading-snug font-semibold text-card-foreground">
              {task.title}
            </h3>
            {!isOverlay && onEdit && onDelete && (
              <div
                className="flex shrink-0 items-center gap-0.5"
                onPointerDown={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => onEdit(task)}
                  aria-label={`Editar tarefa ${task.title}`}
                  title="Editar tarefa"
                  className="grid size-7 place-items-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <Pencil className="size-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(task)}
                  aria-label={`Excluir tarefa ${task.title}`}
                  title="Excluir tarefa"
                  className="grid size-7 place-items-center rounded-md text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {task.description && (
            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
              {task.description}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <PriorityBadge priority={task.priority} />
            {task.dueDate && (
              <Badge
                variant={overdue ? "destructive-light" : "outline"}
                size="sm"
              >
                <Calendar className="size-3" aria-hidden="true" />
                {formatTaskDueDate(task.dueDate)}
              </Badge>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const DEFAULT_COLUMN_KEYS = new Set(["TODO", "IN_PROGRESS", "DONE"]);

export function TaskKanbanBoard({
  columnDefs,
  columns,
  onColumnsChange,
  onCommitMove,
  onCreateInColumn,
  onCreateColumn,
  onDeleteColumn,
  onEditTask,
  onDeleteTask,
  disabled = false,
}: {
  columnDefs: KanbanColumnDef[];
  columns: TaskColumns;
  onColumnsChange: (nextColumns: TaskColumns) => void;
  onCommitMove: (
    nextColumns: TaskColumns,
    meta: KanbanCommitMeta<TaskItem>,
  ) => void;
  onCreateInColumn: (status: TaskStatus) => void;
  onCreateColumn: () => void;
  onDeleteColumn?: (column: KanbanColumnDef) => void;
  onEditTask: (task: TaskItem) => void;
  onDeleteTask: (task: TaskItem) => void;
  disabled?: boolean;
}) {
  const tasksById = new Map<string, TaskItem>();
  for (const col of columnDefs) {
    for (const task of columns[col.key] ?? []) {
      tasksById.set(task.id, task);
    }
  }

  return (
    <div className="overflow-x-auto pb-2">
      <Kanban
        value={columns}
        onValueChange={(nextValue) =>
          onColumnsChange(nextValue as TaskColumns)
        }
        onValueCommit={(nextValue, meta) =>
          onCommitMove(nextValue as TaskColumns, meta)
        }
        getItemValue={(task) => task.id}
        restoreOnCancel
        className="w-full"
      >
        <div className="flex items-start gap-4">
          <KanbanBoard className="flex flex-nowrap items-start gap-4 sm:grid-cols-none">
            {columnDefs.map((col) => {
              const columnTasks = columns[col.key] ?? [];
              const isCustom = !DEFAULT_COLUMN_KEYS.has(col.key);
              return (
                <KanbanColumn
                  key={col.key}
                  value={col.key}
                  className="min-h-[340px] w-[300px] shrink-0 rounded-2xl border border-border/80 bg-surface-column p-3"
                >
                  <div className="mb-3 flex items-center justify-between gap-2 px-0.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <Badge
                        variant={columnBadgeVariant[col.color] ?? "secondary"}
                        size="lg"
                        className="truncate"
                      >
                        {col.title}
                      </Badge>
                      <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-card/80 px-1.5 text-xs font-semibold text-muted-foreground">
                        {columnTasks.length}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      {isCustom && onDeleteColumn && columnDefs.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteColumn(col)}
                          aria-label={`Remover coluna ${col.title}`}
                          title={`Remover coluna ${col.title}`}
                          className="grid size-7 place-items-center rounded-lg text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onCreateInColumn(col.key)}
                        aria-label={`Nova tarefa em ${col.title}`}
                        title={`Adicionar em ${col.title}`}
                        className="grid size-7 place-items-center rounded-lg text-muted-foreground transition hover:bg-card hover:text-foreground hover:shadow-xs"
                      >
                        <Plus className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <KanbanColumnContent
                    value={col.key}
                    className="min-h-[240px] gap-2.5"
                  >
                    {columnTasks.length === 0 ? (
                      <div className="grid min-h-28 place-items-center rounded-xl border border-dashed border-border bg-card/50 px-3 text-center text-xs text-muted-foreground">
                        Nenhuma tarefa em {col.title.toLowerCase()}
                      </div>
                    ) : (
                      columnTasks.map((task) => (
                        <KanbanItem
                          key={task.id}
                          value={task.id}
                          disabled={disabled}
                        >
                          <TaskKanbanCard
                            task={task}
                            onEdit={onEditTask}
                            onDelete={onDeleteTask}
                          />
                        </KanbanItem>
                      ))
                    )}
                  </KanbanColumnContent>
                </KanbanColumn>
              );
            })}
          </KanbanBoard>

          <button
            type="button"
            onClick={onCreateColumn}
            className="flex min-h-[120px] w-[240px] shrink-0 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-surface-column/70 p-4 text-sm font-semibold text-muted-foreground transition hover:border-primary/50 hover:bg-card hover:text-primary"
          >
            <Plus className="size-5" aria-hidden="true" />
            Nova coluna
          </button>
        </div>

        <KanbanOverlay>
          {({ value, variant }) => {
            if (variant !== "item") return null;
            const task = tasksById.get(String(value));
            if (!task) return null;
            return <TaskKanbanCard task={task} isOverlay />;
          }}
        </KanbanOverlay>
      </Kanban>
    </div>
  );
}
