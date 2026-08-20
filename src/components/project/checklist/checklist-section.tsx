"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TaskItem } from "@/components/project/checklist/task-item";
import { TaskComposer } from "@/components/project/checklist/task-composer";
import { GoalHistory } from "@/components/project/checklist/goal-history";
import { EmptyState } from "@/components/shared/empty-state";
import type { Tables } from "@/lib/database.types";
import type { TaskStatus } from "@/lib/constants";

export function ChecklistSection({
  currentGoal,
  completedGoals,
  tasks,
  profiles,
  currentUserId,
  composerRef,
  onSetStatus,
  onUpdateTask,
  onAddTask,
  onDeleteTask,
  onCompleteGoal,
  onAddGoal,
  onMakeGoalCurrent,
}: {
  currentGoal: Tables<"goals"> | null;
  completedGoals: Tables<"goals">[];
  tasks: Tables<"tasks">[];
  profiles: Tables<"profiles">[];
  currentUserId: string;
  composerRef: React.RefObject<HTMLInputElement | null>;
  onSetStatus: (task: Tables<"tasks">, status: TaskStatus) => void;
  onUpdateTask: (task: Tables<"tasks">, patch: Partial<Tables<"tasks">>) => void;
  onAddTask: (input: {
    title: string;
    assignee: string | null;
    dueDate: string | null;
    goalId: string | null;
  }) => void;
  onDeleteTask: (task: Tables<"tasks">) => void;
  onCompleteGoal: (goal: Tables<"goals">) => void;
  onAddGoal: (title: string) => void;
  onMakeGoalCurrent: (goal: Tables<"goals">) => void;
}) {
  const [newGoalTitle, setNewGoalTitle] = useState("");

  const goalTasks = currentGoal
    ? tasks.filter((t) => t.goal_id === currentGoal.id)
    : [];
  // Tasks whose goal was deleted or never set — keep them visible.
  const looseTasks = tasks.filter(
    (t) => !t.goal_id && (!currentGoal || t.goal_id !== currentGoal.id),
  );
  const allDone =
    goalTasks.length > 0 && goalTasks.every((t) => t.status === "done");

  return (
    <section id="checklist" className="scroll-mt-28">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-serif text-base text-primary">Checklist</h2>
        {currentGoal && (
          <Button
            variant={allDone ? "default" : "ghost"}
            size="sm"
            className="gap-1.5"
            onClick={() => onCompleteGoal(currentGoal)}
          >
            <Flag className="size-3.5" />
            Checkpoint reached
          </Button>
        )}
      </div>

      {currentGoal ? (
        <div className="rounded-xl bg-card shadow-card">
          {goalTasks.length === 0 && (
            <p className="px-4 pt-4 text-sm text-muted-foreground">
              No items yet — add the first one below.
            </p>
          )}
          <ul className="divide-y divide-border/60">
            {goalTasks.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                profiles={profiles}
                currentUserId={currentUserId}
                onSetStatus={onSetStatus}
                onUpdate={onUpdateTask}
                onDelete={onDeleteTask}
              />
            ))}
          </ul>
          <TaskComposer
            inputRef={composerRef}
            profiles={profiles}
            currentUserId={currentUserId}
            onAdd={(input) =>
              onAddTask({ ...input, goalId: currentGoal.id })
            }
          />
        </div>
      ) : (
        <EmptyState
          title="No current goal"
          hint='Set the checkpoint this project is driving toward — e.g. "Getting to Closing".'
        >
          <form
            className="mx-auto flex max-w-sm gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newGoalTitle.trim()) return;
              onAddGoal(newGoalTitle.trim());
              setNewGoalTitle("");
            }}
          >
            <Input
              value={newGoalTitle}
              onChange={(e) => setNewGoalTitle(e.target.value)}
              placeholder="New goal"
              className="h-11 bg-card"
            />
            <Button type="submit" className="h-11">
              Set goal
            </Button>
          </form>
        </EmptyState>
      )}

      {looseTasks.length > 0 && (
        <div className="mt-4">
          <p className="mb-1.5 px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Other items
          </p>
          <ul className="divide-y divide-border/60 rounded-xl bg-card shadow-card">
            {looseTasks.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                profiles={profiles}
                currentUserId={currentUserId}
                onSetStatus={onSetStatus}
                onUpdate={onUpdateTask}
                onDelete={onDeleteTask}
              />
            ))}
          </ul>
        </div>
      )}

      <GoalHistory
        goals={completedGoals}
        tasks={tasks}
        onMakeCurrent={onMakeGoalCurrent}
      />
    </section>
  );
}
