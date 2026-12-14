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
export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";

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

export type TaskColumns = Record<TaskStatus, TaskItem[]>;

export const TASK_STATUS_ORDER: TaskStatus[] = ["TODO", "IN_PROGRESS", "DONE"];

export const taskPriorityLabels: Record<TaskPriority, string> = {
  LOW: "Baixa",
  MEDIUM: "Média",
  HIGH: "Alta",
};

export const taskStatusLabels: Record<TaskStatus, string> = {
  TODO: "A fazer",
  IN_PROGRESS: "Em andamento",
  DONE: "Concluída",
};

const columnBadgeVariant: Record<
  TaskStatus,
  "secondary" | "info-light" | "success-light"
> = {
  TODO: "secondary",
  IN_PROGRESS: "info-light",
  DONE: "success-light",
};

const priorityBadgeVariant: Record<
  TaskPriority,
  "info-light" | "warning-light" | "destructive-light"
> = {
  LOW: "info-light",
  MEDIUM: "warning-light",
  HIGH: "destructive-light",
};

export function groupTasksByStatus(tasks: TaskItem[]): TaskColumns {
  const columns: TaskColumns = {
    TODO: [],
    IN_PROGRESS: [],
    DONE: [],
  };
  for (const task of tasks) {
    columns[task.status].push(task);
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
          : "hover:border-[#b8c5d3] hover:shadow-sm"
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

export function TaskKanbanBoard({
  columns,
  onColumnsChange,
  onCommitMove,
  onCreateInColumn,
  onEditTask,
  onDeleteTask,
  disabled = false,
}: {
  columns: TaskColumns;
  onColumnsChange: (nextColumns: TaskColumns) => void;
  onCommitMove: (
    nextColumns: TaskColumns,
    meta: KanbanCommitMeta<TaskItem>,
  ) => void;
  onCreateInColumn: (status: TaskStatus) => void;
  onEditTask: (task: TaskItem) => void;
  onDeleteTask: (task: TaskItem) => void;
  disabled?: boolean;
}) {
  const tasksById = new Map<string, TaskItem>();
  for (const status of TASK_STATUS_ORDER) {
    for (const task of columns[status]) {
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
        className="min-w-[780px] lg:min-w-0"
      >
        <KanbanBoard className="grid-cols-3 items-start gap-4">
          {TASK_STATUS_ORDER.map((status) => {
            const columnTasks = columns[status];
            return (
              <KanbanColumn
                key={status}
                value={status}
                className="min-h-[340px] rounded-2xl border border-border/80 bg-[#f1f4f8] p-3"
              >
                <div className="mb-3 flex items-center justify-between gap-2 px-0.5">
                  <div className="flex items-center gap-2">
                    <Badge variant={columnBadgeVariant[status]} size="lg">
                      {taskStatusLabels[status]}
                    </Badge>
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/80 px-1.5 text-xs font-semibold text-muted-foreground">
                      {columnTasks.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCreateInColumn(status)}
                    aria-label={`Nova tarefa em ${taskStatusLabels[status]}`}
                    title={`Adicionar em ${taskStatusLabels[status]}`}
                    className="grid size-7 place-items-center rounded-lg text-muted-foreground transition hover:bg-white hover:text-foreground hover:shadow-xs"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                  </button>
                </div>

                <KanbanColumnContent
                  value={status}
                  className="min-h-[240px] gap-2.5"
                >
                  {columnTasks.length === 0 ? (
                    <div className="grid min-h-28 place-items-center rounded-xl border border-dashed border-border bg-white/50 px-3 text-center text-xs text-muted-foreground">
                      Nenhuma tarefa em {taskStatusLabels[status].toLowerCase()}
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
