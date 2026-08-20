import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { TRANSCRIPTION_MODEL } from "@/lib/constants";

// Whisper on a few-minute clip returns in seconds; the ceiling is for slow
// networks + cold starts. (Vercel Hobby fluid compute allows up to 300s.)
export const maxDuration = 300;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    voiceNoteId?: string;
  } | null;
  const voiceNoteId = body?.voiceNoteId;
  if (!voiceNoteId) {
    return NextResponse.json({ error: "voiceNoteId required" }, { status: 400 });
  }

  // Caller must be a signed-in member; the work happens with the service role.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();

  // Claim the row — conditional update means two concurrent POSTs can't both
  // transcribe (the loser matches 0 rows).
  const { data: claimed } = await admin
    .from("voice_notes")
    .update({ status: "transcribing", error_message: null })
    .eq("id", voiceNoteId)
    .in("status", ["uploaded", "failed"])
    .not("audio_path", "is", null)
    .select()
    .maybeSingle();

  if (!claimed || !claimed.audio_path) {
    const { data: existing } = await admin
      .from("voice_notes")
      .select("status")
      .eq("id", voiceNoteId)
      .maybeSingle();
    if (!existing) {
      return NextResponse.json({ error: "not found" }, { status: 404 });
    }
    // Already transcribing/done, or a dictation note — nothing to do.
    return NextResponse.json({ ok: true, status: existing.status });
  }

  try {
    const { data: audio, error: downloadError } = await admin.storage
      .from("voice-notes")
      .download(claimed.audio_path);
    if (downloadError || !audio) {
      throw new Error(downloadError?.message ?? "audio download failed");
    }

    // Whisper infers the container from the FILENAME extension — always send one.
    const extension = claimed.audio_path.split(".").pop() ?? "webm";
    const form = new FormData();
    form.append(
      "file",
      new File([audio], `audio.${extension}`, {
        type: claimed.mime_type ?? "application/octet-stream",
      }),
    );
    form.append("model", TRANSCRIPTION_MODEL);

    const response = await fetch(
      "https://api.openai.com/v1/audio/transcriptions",
      {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
        body: form,
      },
    );
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      throw new Error(`OpenAI ${response.status}: ${detail}`);
    }
    const result = (await response.json()) as { text?: string };

    await admin
      .from("voice_notes")
      .update({ status: "done", transcript: result.text ?? "" })
      .eq("id", voiceNoteId);

    return NextResponse.json({ ok: true, status: "done" });
  } catch (err) {
    await admin
      .from("voice_notes")
      .update({
        status: "failed",
        error_message:
          err instanceof Error ? err.message.slice(0, 500) : "unknown error",
      })
      .eq("id", voiceNoteId);
    return NextResponse.json({ error: "transcription failed" }, { status: 502 });
  }
}
