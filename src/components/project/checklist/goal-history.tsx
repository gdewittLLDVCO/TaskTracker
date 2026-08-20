"use client";

import { useState } from "react";
import { ChevronDown, Flag } from "lucide-react";
import type { Tables } from "@/lib/database.types";

export function GoalHistory({
  goals,
  tasks,
  onMakeCurrent,
}: {
  goals: Tables<"goals">[];
  tasks: Tables<"tasks">[];
  onMakeCurrent: (goal: Tables<"goals">) => void;
}) {
  const [open, setOpen] = useState(false);
  if (goals.length === 0) return null;

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 px-1 py-2 text-sm text-muted-foreground"
      >
        <ChevronDown
          className={`size-4 transition-transform ${open ? "" : "-rotate-90"}`}
        />
        Checkpoints reached ({goals.length})
      </button>
      {open && (
        <ul className="space-y-2">
          {goals.map((goal) => {
            const count = tasks.filter((t) => t.goal_id === goal.id).length;
            return (
              <li
                key={goal.id}
                className="flex items-center gap-2.5 rounded-lg bg-surface-sunken px-3 py-2.5"
              >
                <Flag className="size-4 shrink-0 text-gold" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{goal.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {goal.completed_at &&
                      new Date(goal.completed_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    {count > 0 && ` · ${count} items`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onMakeCurrent(goal)}
                  className="shrink-0 rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary-foreground"
                >
                  Make current
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
