import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProjectPageClient } from "@/components/project/project-page-client";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  // Malformed ids (not UUIDs) would 400 at PostgREST — treat as not found.
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(projectId)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [projectQ, goalsQ, tasksQ, foldersQ, filesQ, noteQ, voiceQ, profilesQ] =
    await Promise.all([
      supabase.from("projects").select("*").eq("id", projectId).maybeSingle(),
      supabase.from("goals").select("*").eq("project_id", projectId),
      supabase.from("tasks").select("*").eq("project_id", projectId),
      supabase
        .from("folders")
        .select("*")
        .eq("project_id", projectId)
        .order("sort_order"),
      supabase.from("files").select("*").eq("project_id", projectId),
      supabase.from("notes").select("*").eq("project_id", projectId).maybeSingle(),
      supabase.from("voice_notes").select("*").eq("project_id", projectId),
      supabase.from("profiles").select("*"),
    ]);

  if (!projectQ.data) notFound();

  return (
    <ProjectPageClient
      currentUserId={user!.id}
      initial={{
        project: projectQ.data,
        goals: goalsQ.data ?? [],
        tasks: tasksQ.data ?? [],
        folders: foldersQ.data ?? [],
        files: filesQ.data ?? [],
        note: noteQ.data,
        voiceNotes: voiceQ.data ?? [],
        profiles: profilesQ.data ?? [],
      }}
    />
  );
}
