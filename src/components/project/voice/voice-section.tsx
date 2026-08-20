"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Mic, Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { useDictation } from "@/hooks/use-dictation";
import { VoiceNoteCard } from "@/components/project/voice/voice-note-card";
import { RecordSheet } from "@/components/project/voice/record-sheet";
import { DictateSheet } from "@/components/project/voice/dictate-sheet";
import { EmptyState } from "@/components/shared/empty-state";
import type { Tables } from "@/lib/database.types";

export function VoiceSection({
  projectId,
  voiceNotes,
  profileMap,
  currentUserId,
  recordOpen,
  onRecordOpenChange,
  onLocalInsert,
}: {
  projectId: string;
  voiceNotes: Tables<"voice_notes">[];
  profileMap: Map<string, Tables<"profiles">>;
  currentUserId: string;
  recordOpen: boolean;
  onRecordOpenChange: (open: boolean) => void;
  onLocalInsert: (row: Tables<"voice_notes">) => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const dictation = useDictation();
  const [dictateOpen, setDictateOpen] = useState(false);

  const sorted = [...voiceNotes].sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  );

  async function saveRecording(
    blob: Blob,
    seconds: number,
    format: { mimeType: string; extension: string },
  ): Promise<boolean> {
    const id = crypto.randomUUID();
    const path = `${projectId}/${id}.${format.extension}`;

    const { error: uploadError } = await supabase.storage
      .from("voice-notes")
      .upload(path, blob, { contentType: format.mimeType });
    if (uploadError) {
      toast.error("Couldn't upload the recording", {
        description: uploadError.message,
      });
      return false;
    }

    const row: Tables<"voice_notes"> = {
      id,
      project_id: projectId,
      author: currentUserId,
      audio_path: path,
      mime_type: format.mimeType,
      transcript: null,
      duration_seconds: seconds,
      status: "uploaded",
      error_message: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const { error: insertError } = await supabase.from("voice_notes").insert({
      id: row.id,
      project_id: row.project_id,
      author: row.author,
      audio_path: row.audio_path,
      mime_type: row.mime_type,
      duration_seconds: row.duration_seconds,
      status: "uploaded",
    });
    if (insertError) {
      toast.error("Couldn't save the voice note.");
      return false;
    }
    onLocalInsert(row);
    requestTranscription(id);
    return true;
  }

  function requestTranscription(voiceNoteId: string) {
    // Fire-and-forget; the row updates via Realtime. A dropped request leaves
    // the row in "uploaded" — the card grows a Retry button after 5 minutes.
    fetch("/api/transcribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ voiceNoteId }),
    }).catch(() => {});
  }

  async function saveDictation(text: string): Promise<boolean> {
    const id = crypto.randomUUID();
    const row: Tables<"voice_notes"> = {
      id,
      project_id: projectId,
      author: currentUserId,
      audio_path: null,
      mime_type: null,
      transcript: text,
      duration_seconds: null,
      status: "done",
      error_message: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from("voice_notes").insert({
      id,
      project_id: projectId,
      author: currentUserId,
      transcript: text,
      status: "done",
    });
    if (error) {
      toast.error("Couldn't save the note.");
      return false;
    }
    onLocalInsert(row);
    return true;
  }

  return (
    <section id="voice" className="scroll-mt-28">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-serif text-base text-primary">Voice notes</h2>
        <div className="flex gap-2">
          {dictation.supported && (
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5"
              onClick={() => setDictateOpen(true)}
            >
              <Type className="size-3.5" /> Dictate
            </Button>
          )}
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => onRecordOpenChange(true)}
          >
            <Mic className="size-3.5" /> Record
          </Button>
        </div>
      </div>

      {sorted.length === 0 ? (
        <EmptyState
          title="No voice notes yet"
          hint="Recordings are transcribed automatically — audio stays playable."
        />
      ) : (
        <ul className="space-y-3">
          {sorted.map((note) => (
            <VoiceNoteCard
              key={note.id}
              note={note}
              profile={profileMap.get(note.author)}
              isMine={note.author === currentUserId}
              onRetry={() => requestTranscription(note.id)}
            />
          ))}
        </ul>
      )}

      <RecordSheet
        open={recordOpen}
        onOpenChange={onRecordOpenChange}
        onSave={saveRecording}
      />
      {dictation.supported && (
        <DictateSheet
          open={dictateOpen}
          onOpenChange={setDictateOpen}
          dictation={dictation}
          onSave={saveDictation}
        />
      )}
    </section>
  );
}
