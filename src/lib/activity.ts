import type { Tables } from "@/lib/database.types";

export type ActivityRow = Tables<"activity"> & {
  actor_profile?: Pick<Tables<"profiles">, "full_name" | "avatar_color"> | null;
};

/**
 * The DB trigger writes `summary` as the human phrase minus the actor
 * ("checked off \"Septic permits\""), so rendering is actor + summary.
 */
export function renderActor(row: ActivityRow, currentUserId: string): string {
  if (!row.actor) return "System";
  if (row.actor === currentUserId) return "You";
  return row.actor_profile?.full_name ?? "Someone";
}

/** Icon bucket for a verb — keeps lucide imports in one switch at the callsite. */
export function verbKind(
  verb: string,
): "task" | "file" | "voice" | "note" | "goal" | "phase" {
  if (verb.startsWith("task.")) return "task";
  if (verb.startsWith("file.")) return "file";
  if (verb.startsWith("voice_note.")) return "voice";
  if (verb.startsWith("note.")) return "note";
  if (verb.startsWith("goal.")) return "goal";
  return "phase";
}
