"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PHASES } from "@/lib/constants";
import type { Tables } from "@/lib/database.types";

export function ProjectHeader({
  project,
  currentGoal,
  tasks,
  onSetPhase,
}: {
  project: Tables<"projects">;
  currentGoal: Tables<"goals"> | null;
  tasks: Tables<"tasks">[];
  onSetPhase: (phase: string) => void;
}) {
  const goalTasks = currentGoal
    ? tasks.filter((t) => t.goal_id === currentGoal.id)
    : [];
  const outstanding = goalTasks.filter((t) => t.status !== "done").length;

  return (
    <header className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-serif text-xl text-primary">{project.name}</h1>
          {project.address && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {project.address}
            </p>
          )}
        </div>
        <Select value={project.phase} onValueChange={onSetPhase}>
          <SelectTrigger size="sm" className="w-auto gap-1.5 rounded-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PHASES.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {currentGoal && (
        <div className="flex items-center gap-2 rounded-lg bg-card px-3 py-2.5 shadow-card">
          <span className="size-2 shrink-0 rounded-full bg-gold" />
          <p className="min-w-0 flex-1 truncate text-sm font-medium">
            {currentGoal.title}
          </p>
          {goalTasks.length > 0 && (
            <p className="shrink-0 text-xs text-muted-foreground">
              {goalTasks.length - outstanding}/{goalTasks.length} done
            </p>
          )}
        </div>
      )}
    </header>
  );
}
