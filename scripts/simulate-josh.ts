/**
 * Simulates Josh acting from his own device, for realtime verification.
 * Run from the repo root:  npx tsx <path>/josh-sim.ts [task|note|presence]
 */
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

const action = process.argv[2] ?? "task";

async function main() {
  const { data: auth, error: authError } =
    await supabase.auth.signInWithPassword({
      email: process.env.SEED_JOSH_EMAIL!,
      password: process.env.SEED_JOSH_PASSWORD!,
    });
  if (authError) throw authError;
  console.log(`signed in as ${auth.user?.email}`);

  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("name", "2151 SC 61")
    .single();
  if (!project) throw new Error("project not found");

  if (action === "task") {
    const { data: task } = await supabase
      .from("tasks")
      .select("id, status")
      .eq("project_id", project.id)
      .eq("title", "Grass cut")
      .single();
    if (!task) throw new Error("task not found");
    const next = task.status === "done" ? "open" : "done";
    const { error } = await supabase
      .from("tasks")
      .update({ status: next })
      .eq("id", task.id);
    if (error) throw error;
    console.log(`"Grass cut" -> ${next}`);
  }

  if (action === "note") {
    const { data: note } = await supabase
      .from("notes")
      .select("*")
      .eq("project_id", project.id)
      .single();
    if (!note) throw new Error("note not found");
    const { data: updated, error } = await supabase
      .from("notes")
      .update({
        content:
          "Josh here — septic guy is coming Thursday morning, closing attorney has the docs.",
        version: note.version + 1,
        updated_by: auth.user!.id,
      })
      .eq("project_id", project.id)
      .eq("version", note.version)
      .select()
      .maybeSingle();
    if (error) throw error;
    console.log(updated ? `note saved (v${updated.version})` : "VERSION CONFLICT");
  }

  if (action === "voice") {
    // Upload a local audio file as a voice note (path in argv[3]).
    const { readFileSync } = await import("node:fs");
    const filePath = process.argv[3];
    if (!filePath) throw new Error("usage: voice <path-to-audio.wav>");
    const audio = readFileSync(filePath);
    const id = crypto.randomUUID();
    const path = `${project.id}/${id}.wav`;
    const { error: uploadError } = await supabase.storage
      .from("voice-notes")
      .upload(path, audio, { contentType: "audio/wav" });
    if (uploadError) throw uploadError;
    const { error: insertError } = await supabase.from("voice_notes").insert({
      id,
      project_id: project.id,
      author: auth.user!.id,
      audio_path: path,
      mime_type: "audio/wav",
      duration_seconds: 9,
      status: "uploaded",
    });
    if (insertError) throw insertError;
    console.log(`voice note uploaded: ${id}`);
  }

  if (action === "status") {
    const { data } = await supabase
      .from("voice_notes")
      .select("id, status, transcript, error_message")
      .eq("project_id", project.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    console.log(JSON.stringify(data, null, 2));
  }

  if (action === "presence") {
    await supabase.realtime.setAuth();
    const channel = supabase.channel(`project:${project.id}`, {
      config: { presence: { key: auth.user!.id }, private: true },
    });
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("subscribe timeout")), 10000);
      channel.subscribe((status, err) => {
        console.log(`channel status: ${status}${err ? ` (${err.message})` : ""}`);
        if (status === "SUBSCRIBED") {
          clearTimeout(timeout);
          channel.track({
            user_id: auth.user!.id,
            name: "Josh",
            editing_note: true,
          });
          resolve();
        }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          clearTimeout(timeout);
          reject(new Error(`channel ${status}${err ? `: ${err.message}` : ""}`));
        }
      });
    });
    console.log("presence tracked (editing_note: true) — holding 15s…");
    await new Promise((r) => setTimeout(r, 15000));
    await channel.untrack();
    console.log("presence released");
  }

  await supabase.auth.signOut();
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
