"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Mic, RotateCcw, Type } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { UserChip } from "@/components/shared/user-chip";
import { RelativeTime } from "@/components/shared/relative-time";
import { formatDuration } from "@/lib/format";
import type { Tables } from "@/lib/database.types";

export function VoiceNoteCard({
  note,
  profile,
  isMine,
  onRetry,
}: {
  note: Tables<"voice_notes">;
  profile: Tables<"profiles"> | undefined;
  isMine: boolean;
  onRetry: () => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!note.audio_path) return;
    supabase.storage
      .from("voice-notes")
      .createSignedUrl(note.audio_path, 3600)
      .then(({ data }) => {
        if (!cancelled && data) setAudioUrl(data.signedUrl);
      });
    return () => {
      cancelled = true;
    };
  }, [note.audio_path, supabase]);

  const pending = note.status === "uploaded" || note.status === "transcribing";
  // Flips true 5 minutes after creation while still pending → Retry appears
  // even if the user just left the page open.
  const [staleTick, setStaleTick] = useState(false);
  useEffect(() => {
    if (!pending) return;
    const staleAt = new Date(note.created_at).getTime() + 5 * 60 * 1000;
    const t = setTimeout(
      () => setStaleTick(true),
      Math.max(0, staleAt - Date.now()),
    );
    return () => clearTimeout(t);
  }, [pending, note.created_at]);
  const stale = pending && staleTick;
  const isDictation = !note.audio_path;

  return (
    <li className="rounded-xl bg-card p-4 shadow-card animate-fade-slide-in">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <UserChip profile={profile ?? null} size="sm" />
        <span className="font-medium text-foreground">
          {isMine ? "You" : (profile?.full_name ?? "Someone")}
        </span>
        <span className="inline-flex items-center gap-1">
          {isDictation ? (
            <>
              <Type className="size-3" /> dictated
            </>
          ) : (
            <>
              <Mic className="size-3" />
              {note.duration_seconds != null &&
                formatDuration(Number(note.duration_seconds))}
            </>
          )}
        </span>
        <RelativeTime iso={note.created_at} className="ml-auto" />
      </div>

      {audioUrl && (
        <audio
          controls
          preload="none"
          src={audioUrl}
          className="mt-3 h-10 w-full"
        />
      )}

      <div className="mt-3 text-[15px] leading-relaxed">
        {note.status === "done" && note.transcript && (
          <p className="whitespace-pre-wrap">{note.transcript}</p>
        )}
        {note.status === "done" && !note.transcript && (
          <p className="text-sm text-muted-foreground">(empty transcript)</p>
        )}
        {pending && !stale && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" /> Transcribing…
          </p>
        )}
        {(note.status === "failed" || stale) && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-status-blocked">
              {note.status === "failed"
                ? "Transcription failed — audio is saved."
                : "Transcription is taking a while."}
            </span>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs"
            >
              <RotateCcw className="size-3" /> Retry
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
