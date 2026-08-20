"use client";

import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  useProjectChannel,
  type PresencePeer,
  type RowPayload,
} from "@/hooks/use-project-channel";
import { ProjectHeader } from "@/components/project/project-header";
import { SectionNav } from "@/components/project/section-nav";
import { BottomActionBar } from "@/components/project/bottom-action-bar";
import { ChecklistSection } from "@/components/project/checklist/checklist-section";
import { FilesSection } from "@/components/project/files/files-section";
import { NotesSection } from "@/components/project/notes/notes-section";
import { VoiceSection } from "@/components/project/voice/voice-section";
import type { Tables } from "@/lib/database.types";
import type { TaskStatus } from "@/lib/constants";

export type ProjectInitialData = {
  project: Tables<"projects">;
  goals: Tables<"goals">[];
  tasks: Tables<"tasks">[];
  folders: Tables<"folders">[];
  files: Tables<"files">[];
  note: Tables<"notes"> | null;
  voiceNotes: Tables<"voice_notes">[];
  profiles: Tables<"profiles">[];
};

/** Row-merge reducer: the entire "cache" strategy for realtime payloads. */
function mergeById<T extends { id: string }>(
  list: T[],
  payload: RowPayload<T>,
): T[] {
  if (payload.eventType === "INSERT") {
    const row = payload.new;
    return list.some((r) => r.id === row.id) ? list : [...list, row];
  }
  if (payload.eventType === "UPDATE") {
    const row = payload.new;
    return list.some((r) => r.id === row.id)
      ? list.map((r) => (r.id === row.id ? row : r))
      : [...list, row];
  }
  const oldId = (payload.old as { id?: string }).id;
  return oldId ? list.filter((r) => r.id !== oldId) : list;
}

export function ProjectPageClient({
  initial,
  currentUserId,
}: {
  initial: ProjectInitialData;
  currentUserId: string;
}) {
  const supabase = useMemo(() => createClient(), []);

  const [project, setProject] = useState(initial.project);
  const [goals, setGoals] = useState(initial.goals);
  const [tasks, setTasks] = useState(initial.tasks);
  const [files, setFiles] = useState(initial.files);
  const [voiceNotes, setVoiceNotes] = useState(initial.voiceNotes);
  const [note, setNote] = useState(initial.note);
  const [peers, setPeers] = useState<PresencePeer[]>([]);

  const profiles = initial.profiles;
  const me = profiles.find((p) => p.id === currentUserId) ?? null;
  const profileMap = useMemo(
    () => new Map(profiles.map((p) => [p.id, p])),
    [profiles],
  );

  const pendingTaskRef = useRef(
    new Map<string, { expected: TaskStatus; prev: Tables<"tasks"> }>(),
  );

  const { trackEditingNote } = useProjectChannel(
    project.id,
    { id: currentUserId, name: me?.full_name ?? "Someone" },
    {
      onTask: (p) => {
        if (p.eventType === "UPDATE") {
          pendingTaskRef.current.delete(p.new.id);
        }
        setTasks((list) => mergeById(list, p));
      },
      onGoal: (p) => setGoals((list) => mergeById(list, p)),
      onFile: (p) => setFiles((list) => mergeById(list, p)),
      onVoiceNote: (p) => setVoiceNotes((list) => mergeById(list, p)),
      onNote: (p) => {
        if (p.eventType !== "DELETE") setNote(p.new);
      },
      onProject: (p) => {
        if (p.eventType === "UPDATE") setProject(p.new);
      },
      onPresence: setPeers,
      onResync: refetchAll,
    },
  );

  async function refetchAll() {
    const [projectQ, goalsQ, tasksQ, filesQ, noteQ, voiceQ] =
      await Promise.all([
        supabase.from("projects").select("*").eq("id", project.id).maybeSingle(),
        supabase.from("goals").select("*").eq("project_id", project.id),
        supabase.from("tasks").select("*").eq("project_id", project.id),
        supabase.from("files").select("*").eq("project_id", project.id),
        supabase.from("notes").select("*").eq("project_id", project.id).maybeSingle(),
        supabase.from("voice_notes").select("*").eq("project_id", project.id),
      ]);
    if (projectQ.data) setProject(projectQ.data);
    if (goalsQ.data) setGoals(goalsQ.data);
    if (tasksQ.data) setTasks(tasksQ.data);
    if (filesQ.data) setFiles(filesQ.data);
    if (noteQ.data) setNote(noteQ.data);
    if (voiceQ.data) setVoiceNotes(voiceQ.data);
  }

  // ── tasks ──────────────────────────────────────────────────────────────────
  async function setTaskStatus(task: Tables<"tasks">, next: TaskStatus) {
    pendingTaskRef.current.set(task.id, { expected: next, prev: task });
    setTasks((list) =>
      list.map((t) => (t.id === task.id ? { ...t, status: next } : t)),
    );
    const { error } = await supabase
      .from("tasks")
      .update({ status: next })
      .eq("id", task.id);
    if (error) {
      const pending = pendingTaskRef.current.get(task.id);
      pendingTaskRef.current.delete(task.id);
      if (pending) {
        setTasks((list) =>
          list.map((t) => (t.id === task.id ? pending.prev : t)),
        );
      }
      toast.error("Couldn't update the task", {
        action: { label: "Retry", onClick: () => setTaskStatus(task, next) },
      });
    }
  }

  async function updateTask(
    task: Tables<"tasks">,
    patch: Partial<Tables<"tasks">>,
  ) {
    setTasks((list) =>
      list.map((t) => (t.id === task.id ? { ...t, ...patch } : t)),
    );
    const { error } = await supabase.from("tasks").update(patch).eq("id", task.id);
    if (error) {
      setTasks((list) => list.map((t) => (t.id === task.id ? task : t)));
      toast.error("Couldn't save the change.");
    }
  }

  async function addTask(input: {
    title: string;
    assignee: string | null;
    dueDate: string | null;
    goalId: string | null;
  }) {
    const now = new Date().toISOString();
    const row: Tables<"tasks"> = {
      id: crypto.randomUUID(),
      project_id: project.id,
      goal_id: input.goalId,
      title: input.title,
      status: "open",
      assignee: input.assignee,
      due_date: input.dueDate,
      notes: null,
      sort_order:
        Math.max(0, ...tasks.map((t) => t.sort_order)) + 1,
      created_by: currentUserId,
      completed_at: null,
      created_at: now,
      updated_at: now,
    };
    setTasks((list) => [...list, row]);
    const { error } = await supabase.from("tasks").insert({
      id: row.id,
      project_id: row.project_id,
      goal_id: row.goal_id,
      title: row.title,
      assignee: row.assignee,
      due_date: row.due_date,
      sort_order: row.sort_order,
      created_by: currentUserId,
    });
    if (error) {
      setTasks((list) => list.filter((t) => t.id !== row.id));
      toast.error("Couldn't add the task.");
    }
  }

  async function deleteTask(task: Tables<"tasks">) {
    setTasks((list) => list.filter((t) => t.id !== task.id));
    const { error } = await supabase.from("tasks").delete().eq("id", task.id);
    if (error) {
      setTasks((list) => [...list, task]);
      toast.error("Couldn't delete the task.");
    }
  }

  // ── project / goals ────────────────────────────────────────────────────────
  async function setPhase(phase: string) {
    const prev = project;
    setProject({ ...project, phase });
    const { error } = await supabase
      .from("projects")
      .update({ phase })
      .eq("id", project.id);
    if (error) {
      setProject(prev);
      toast.error("Couldn't change the phase.");
    }
  }

  async function completeGoal(goal: Tables<"goals">) {
    const completedAt = new Date().toISOString();
    setGoals((list) =>
      list.map((g) =>
        g.id === goal.id
          ? { ...g, is_current: false, completed_at: completedAt }
          : g,
      ),
    );
    const { error } = await supabase
      .from("goals")
      .update({ is_current: false, completed_at: completedAt })
      .eq("id", goal.id);
    if (error) {
      setGoals((list) => list.map((g) => (g.id === goal.id ? goal : g)));
      toast.error("Couldn't complete the goal.");
    }
  }

  async function addGoal(title: string) {
    const goalId = crypto.randomUUID();
    const hasCurrent = goals.some((g) => g.is_current);
    const row: Tables<"goals"> = {
      id: goalId,
      project_id: project.id,
      title,
      is_current: !hasCurrent,
      sort_order: Math.max(0, ...goals.map((g) => g.sort_order)) + 1,
      completed_at: null,
      created_by: currentUserId,
      created_at: new Date().toISOString(),
    };
    setGoals((list) => [...list, row]);
    const { error } = await supabase.from("goals").insert({
      id: row.id,
      project_id: row.project_id,
      title: row.title,
      is_current: row.is_current,
      sort_order: row.sort_order,
      created_by: currentUserId,
    });
    if (error) {
      setGoals((list) => list.filter((g) => g.id !== goalId));
      toast.error("Couldn't add the goal.");
      return;
    }
    if (hasCurrent) {
      // Switch atomically via the RPC (partial unique index forbids two currents).
      const { error: rpcError } = await supabase.rpc("set_current_goal", {
        p_goal_id: goalId,
      });
      if (!rpcError) {
        setGoals((list) =>
          list.map((g) => ({ ...g, is_current: g.id === goalId })),
        );
      }
    }
  }

  async function makeGoalCurrent(goal: Tables<"goals">) {
    const prev = goals;
    setGoals((list) =>
      list.map((g) => ({
        ...g,
        is_current: g.id === goal.id,
        completed_at: g.id === goal.id ? null : g.completed_at,
      })),
    );
    const { error } = await supabase.rpc("set_current_goal", {
      p_goal_id: goal.id,
    });
    if (error) {
      setGoals(prev);
      toast.error("Couldn't switch the goal.");
      return;
    }
    // Re-opening a completed checkpoint also clears its completed date.
    if (goal.completed_at) {
      await supabase
        .from("goals")
        .update({ completed_at: null })
        .eq("id", goal.id);
    }
  }

  // ── derived ────────────────────────────────────────────────────────────────
  const currentGoal = goals.find((g) => g.is_current) ?? null;
  const completedGoals = goals
    .filter((g) => g.completed_at && !g.is_current)
    .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
  const sortedTasks = [...tasks].sort(
    (a, b) =>
      a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at),
  );
  const editingPeer = peers.find((p) => p.editing_note) ?? null;

  const composerRef = useRef<HTMLInputElement | null>(null);
  const uploadRef = useRef<HTMLInputElement | null>(null);
  const [recordOpen, setRecordOpen] = useState(false);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 p-4 pb-28">
      <ProjectHeader
        project={project}
        currentGoal={currentGoal}
        tasks={sortedTasks}
        onSetPhase={setPhase}
      />
      <SectionNav />

      <div className="mt-6 space-y-10">
        <ChecklistSection
          currentGoal={currentGoal}
          completedGoals={completedGoals}
          tasks={sortedTasks}
          profiles={profiles}
          currentUserId={currentUserId}
          composerRef={composerRef}
          onSetStatus={setTaskStatus}
          onUpdateTask={updateTask}
          onAddTask={addTask}
          onDeleteTask={deleteTask}
          onCompleteGoal={completeGoal}
          onAddGoal={addGoal}
          onMakeGoalCurrent={makeGoalCurrent}
        />

        <NotesSection
          note={note}
          projectId={project.id}
          currentUserId={currentUserId}
          editingPeer={editingPeer}
          onTrackEditing={trackEditingNote}
          onNoteSaved={setNote}
        />

        <FilesSection
          projectId={project.id}
          folders={initial.folders}
          files={files}
          profileMap={profileMap}
          currentUserId={currentUserId}
          uploadInputRef={uploadRef}
          onLocalInsert={(row) =>
            setFiles((list) =>
              list.some((f) => f.id === row.id) ? list : [...list, row],
            )
          }
          onLocalRemove={(id) =>
            setFiles((list) => list.filter((f) => f.id !== id))
          }
          onRestore={(row) => setFiles((list) => [...list, row])}
        />

        <VoiceSection
          projectId={project.id}
          voiceNotes={voiceNotes}
          profileMap={profileMap}
          currentUserId={currentUserId}
          recordOpen={recordOpen}
          onRecordOpenChange={setRecordOpen}
          onLocalInsert={(row) =>
            setVoiceNotes((list) =>
              list.some((v) => v.id === row.id) ? list : [...list, row],
            )
          }
        />
      </div>

      <BottomActionBar
        onAddTask={() => {
          composerRef.current?.scrollIntoView({ block: "center" });
          composerRef.current?.focus();
        }}
        onRecord={() => setRecordOpen(true)}
        onUpload={() => uploadRef.current?.click()}
      />
    </main>
  );
}
