"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import type { Tables } from "@/lib/database.types";

/**
 * Inline add row. Assignee is a cycling chip (Nobody → Me → other members)
 * so assigning takes one thumb-tap, no menu.
 */
export function TaskComposer({
  inputRef,
  profiles,
  currentUserId,
  onAdd,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  profiles: Tables<"profiles">[];
  currentUserId: string;
  onAdd: (input: {
    title: string;
    assignee: string | null;
    dueDate: string | null;
  }) => void;
}) {
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  // Cycle order: nobody, me, then everyone else.
  const cycle: (string | null)[] = [
    null,
    currentUserId,
    ...profiles.filter((p) => p.id !== currentUserId).map((p) => p.id),
  ];
  const [assigneeIdx, setAssigneeIdx] = useState(0);
  const assignee = cycle[assigneeIdx] ?? null;
  const assigneeProfile = profiles.find((p) => p.id === assignee);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd({ title: title.trim(), assignee, dueDate: dueDate || null });
    setTitle("");
    setDueDate("");
    inputRef.current?.focus();
  }

  return (
    <form
      onSubmit={submit}
      className="flex items-center gap-2 border-t border-border/60 px-3 py-2"
    >
      <Plus className="size-4 shrink-0 text-muted-foreground" />
      <input
        ref={inputRef}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add an item…"
        className="h-11 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
      />
      <button
        type="button"
        aria-label="Cycle assignee"
        onClick={() => setAssigneeIdx((i) => (i + 1) % cycle.length)}
        className={`h-8 shrink-0 rounded-full px-2.5 text-xs ${
          assignee ? "text-primary-foreground" : "bg-secondary text-muted-foreground"
        }`}
        style={
          assignee
            ? { backgroundColor: assigneeProfile?.avatar_color ?? "#8A8378" }
            : undefined
        }
      >
        {assignee
          ? assignee === currentUserId
            ? "Me"
            : (assigneeProfile?.full_name?.[0] ?? "?")
          : "@"}
      </button>
      <input
        type="date"
        aria-label="Due date"
        value={dueDate}
        onChange={(e) => setDueDate(e.target.value)}
        className="h-8 w-8 shrink-0 rounded-full bg-secondary px-1.5 text-xs text-muted-foreground [&::-webkit-calendar-picker-indicator]:m-0 [&::-webkit-calendar-picker-indicator]:p-0"
      />
      <button
        type="submit"
        disabled={!title.trim()}
        className="h-8 shrink-0 rounded-full bg-primary px-3 text-xs text-primary-foreground disabled:opacity-40"
      >
        Add
      </button>
    </form>
  );
}
