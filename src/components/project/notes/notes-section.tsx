"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import type { PresencePeer } from "@/hooks/use-project-channel";
import type { Tables } from "@/lib/database.types";

type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * One shared doc per project. Last-write-wins with a version guard:
 * UPDATE ... WHERE version = expected — 0 rows matched means the other person
 * saved first, and we surface that instead of silently clobbering.
 */
export function NotesSection({
  note,
  projectId,
  currentUserId,
  editingPeer,
  onTrackEditing,
  onNoteSaved,
}: {
  note: Tables<"notes"> | null;
  projectId: string;
  currentUserId: string;
  editingPeer: PresencePeer | null;
  onTrackEditing: (editing: boolean) => void;
  onNoteSaved: (note: Tables<"notes">) => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [content, setContent] = useState(note?.content ?? "");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [pendingRemote, setPendingRemote] = useState<Tables<"notes"> | null>(
    null,
  );

  const dirtyRef = useRef(false);
  const versionRef = useRef(note?.version ?? 0);
  const contentRef = useRef(content);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);
  useEffect(() => {
    contentRef.current = content;
  }, [content]);

  // Incoming realtime update (parent state changed).
  useEffect(() => {
    if (!note) return;
    if (note.version === versionRef.current) return; // our own echo
    if (!dirtyRef.current && !savingRef.current) {
      setContent(note.content);
      versionRef.current = note.version;
      setPendingRemote(null);
    } else {
      setPendingRemote(note);
    }
  }, [note]);

  async function save(expectedOverride?: number) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaveState("saving");
    const body = contentRef.current;
    const expected = expectedOverride ?? versionRef.current;

    const { data, error } = await supabase
      .from("notes")
      .update({ content: body, version: expected + 1, updated_by: currentUserId })
      .eq("project_id", projectId)
      .eq("version", expected)
      .select()
      .maybeSingle();

    savingRef.current = false;

    if (error) {
      setSaveState("error");
      toast.error("Couldn't save the notes", {
        action: { label: "Retry", onClick: () => save() },
      });
      return;
    }

    if (!data) {
      // Version mismatch — someone else saved first. Fetch theirs and ask.
      const { data: latest } = await supabase
        .from("notes")
        .select("*")
        .eq("project_id", projectId)
        .maybeSingle();
      if (latest) setPendingRemote(latest);
      setSaveState("idle");
      return;
    }

    versionRef.current = data.version;
    dirtyRef.current = contentRef.current !== body;
    setSaveState("saved");
    onNoteSaved(data);
    if (dirtyRef.current) scheduleSave(); // typed during the flight
  }

  function scheduleSave() {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => save(), 1200);
  }

  function flush() {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (dirtyRef.current && !savingRef.current) save();
  }

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function useTheirs() {
    if (!pendingRemote) return;
    setContent(pendingRemote.content);
    versionRef.current = pendingRemote.version;
    dirtyRef.current = false;
    setPendingRemote(null);
  }

  function keepMine() {
    if (!pendingRemote) return;
    const theirVersion = pendingRemote.version;
    versionRef.current = theirVersion;
    setPendingRemote(null);
    save(theirVersion);
  }

  return (
    <section id="notes" className="scroll-mt-28">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-serif text-base text-primary">Live notes</h2>
        <p className="text-xs text-muted-foreground">
          {saveState === "saving" && "Saving…"}
          {saveState === "saved" && "Saved"}
          {saveState === "error" && (
            <span className="text-destructive">Save failed</span>
          )}
        </p>
      </div>

      {editingPeer && (
        <p className="mb-2 flex items-center gap-1.5 rounded-lg bg-status-progress-bg px-3 py-2 text-xs text-status-progress">
          <span className="size-1.5 animate-pulse rounded-full bg-status-progress" />
          {editingPeer.name} is editing… latest save wins.
        </p>
      )}

      {pendingRemote && (
        <div className="mb-2 rounded-lg bg-status-progress-bg px-3 py-2.5 text-sm text-status-progress">
          <p>Notes changed while you were typing.</p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="outline" onClick={useTheirs}>
              Load theirs
            </Button>
            <Button size="sm" variant="outline" onClick={keepMine}>
              Keep mine
            </Button>
          </div>
        </div>
      )}

      <textarea
        value={content}
        onChange={(e) => {
          setContent(e.target.value);
          dirtyRef.current = true;
          setSaveState("idle");
          scheduleSave();
        }}
        onFocus={() => onTrackEditing(true)}
        onBlur={() => {
          onTrackEditing(false);
          flush();
        }}
        placeholder="Shared notes — anything either of you types shows up for the other within a second or two."
        className="field-sizing-content min-h-40 w-full resize-none rounded-xl bg-card p-4 text-[15px] leading-relaxed shadow-card outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring/40"
      />
    </section>
  );
}
