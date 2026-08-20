"use client";

import { useState } from "react";
import {
  Check,
  Circle,
  CircleAlert,
  CircleDashed,
  Trash2,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { UserChip } from "@/components/shared/user-chip";
import { TASK_STATUSES, type TaskStatus } from "@/lib/constants";
import type { Tables } from "@/lib/database.types";

const STATUS_STYLE: Record<
  TaskStatus,
  { fg: string; bg: string; label: string }
> = {
  open: { fg: "text-status-open", bg: "bg-status-open-bg", label: "Open" },
  in_progress: {
    fg: "text-status-progress",
    bg: "bg-status-progress-bg",
    label: "In progress",
  },
  blocked: {
    fg: "text-status-blocked",
    bg: "bg-status-blocked-bg",
    label: "Blocked",
  },
  done: { fg: "text-status-done", bg: "bg-status-done-bg", label: "Done" },
};

function StatusIcon({ status }: { status: TaskStatus }) {
  const cls = `size-4 ${STATUS_STYLE[status].fg}`;
  if (status === "done") return <Check className={cls} />;
  if (status === "blocked") return <CircleAlert className={cls} />;
  if (status === "in_progress") return <CircleDashed className={cls} />;
  return <Circle className={cls} />;
}

export function TaskItem({
  task,
  profiles,
  currentUserId,
  onSetStatus,
  onUpdate,
  onDelete,
}: {
  task: Tables<"tasks">;
  profiles: Tables<"profiles">[];
  currentUserId: string;
  onSetStatus: (task: Tables<"tasks">, status: TaskStatus) => void;
  onUpdate: (task: Tables<"tasks">, patch: Partial<Tables<"tasks">>) => void;
  onDelete: (task: Tables<"tasks">) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const status = task.status as TaskStatus;
  const done = status === "done";
  const assigneeProfile = profiles.find((p) => p.id === task.assignee) ?? null;
  const overdue =
    !done && task.due_date && task.due_date < new Date().toISOString().slice(0, 10);

  return (
    <li className="flex items-center gap-1 px-2 py-1 animate-fade-slide-in">
      {/* 48px hit area, one tap toggles done <-> open */}
      <button
        type="button"
        aria-label={done ? "Reopen" : "Mark done"}
        onClick={() => onSetStatus(task, done ? "open" : "done")}
        className="flex size-12 shrink-0 items-center justify-center"
      >
        <span
          className={`flex size-6 items-center justify-center rounded-full border transition-colors ${
            done
              ? "border-status-done bg-status-done text-white"
              : "border-border bg-background"
          }`}
        >
          {done && <Check className="size-3.5" />}
        </span>
      </button>

      <div className="min-w-0 flex-1 py-1.5">
        <p
          className={`text-[15px] leading-snug ${
            done ? "text-muted-foreground line-through" : "text-foreground"
          }`}
        >
          {task.title}
        </p>
        {(task.due_date || task.notes) && (
          <p className="mt-0.5 text-xs text-muted-foreground">
            {task.due_date && (
              <span className={overdue ? "font-medium text-status-blocked" : ""}>
                Due{" "}
                {new Date(`${task.due_date}T00:00:00`).toLocaleDateString(
                  "en-US",
                  { month: "short", day: "numeric" },
                )}
              </span>
            )}
            {task.due_date && task.notes && " · "}
            {task.notes}
          </p>
        )}
      </div>

      {assigneeProfile && <UserChip profile={assigneeProfile} size="sm" />}

      <Popover open={menuOpen} onOpenChange={setMenuOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Task options"
            className={`ml-1 flex h-8 items-center gap-1 rounded-full px-2.5 text-xs ${STATUS_STYLE[status].bg} ${STATUS_STYLE[status].fg}`}
          >
            <StatusIcon status={status} />
            <span className="hidden sm:inline">{STATUS_STYLE[status].label}</span>
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-56 p-2">
          <div className="space-y-0.5">
            {TASK_STATUSES.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => {
                  onSetStatus(task, s.value);
                  setMenuOpen(false);
                }}
                className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-secondary ${
                  s.value === status ? "bg-secondary" : ""
                }`}
              >
                <StatusIcon status={s.value} />
                {s.label}
              </button>
            ))}
          </div>

          <div className="mt-2 border-t border-border pt-2">
            <p className="px-2 pb-1 text-xs text-muted-foreground">Assign to</p>
            <div className="flex gap-1 px-2">
              <button
                type="button"
                onClick={() => onUpdate(task, { assignee: null })}
                className={`rounded-full px-2.5 py-1 text-xs ${
                  !task.assignee
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary"
                }`}
              >
                Nobody
              </button>
              {profiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onUpdate(task, { assignee: p.id })}
                  className={`rounded-full px-2.5 py-1 text-xs ${
                    task.assignee === p.id
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary"
                  }`}
                >
                  {p.id === currentUserId ? "Me" : p.full_name}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-2 border-t border-border pt-2">
            <p className="px-2 pb-1 text-xs text-muted-foreground">Due date</p>
            <input
              type="date"
              value={task.due_date ?? ""}
              onChange={(e) =>
                onUpdate(task, { due_date: e.target.value || null })
              }
              className="mx-2 h-9 w-[calc(100%-1rem)] rounded-md border border-border bg-background px-2 text-sm"
            />
          </div>

          <div className="mt-2 border-t border-border pt-1">
            <button
              type="button"
              onClick={() => {
                onDelete(task);
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm text-destructive hover:bg-status-blocked-bg"
            >
              <Trash2 className="size-4" /> Delete
            </button>
          </div>
        </PopoverContent>
      </Popover>
    </li>
  );
}
