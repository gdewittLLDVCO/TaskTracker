import { createClient } from "@/lib/supabase/server";
import { PipelineList } from "@/components/dashboard/pipeline-list";
import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { DashboardRefresher } from "@/components/dashboard/dashboard-refresher";
import { NewProjectSheet } from "@/components/dashboard/new-project-sheet";
import { EmptyState } from "@/components/shared/empty-state";
import type { ProjectCardData } from "@/components/dashboard/project-card";
import type { ActivityRow } from "@/lib/activity";

export default async function Dashboard() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [projectsQ, goalsQ, tasksQ, activityQ, profilesQ] = await Promise.all([
    supabase.from("projects").select("*").order("created_at"),
    supabase.from("goals").select("*").eq("is_current", true),
    supabase.from("tasks").select("id, project_id, goal_id, status"),
    supabase
      .from("activity")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("profiles").select("*"),
  ]);

  const projects = projectsQ.data ?? [];
  const currentGoals = goalsQ.data ?? [];
  const tasks = tasksQ.data ?? [];
  const activity = activityQ.data ?? [];
  const profiles = new Map((profilesQ.data ?? []).map((p) => [p.id, p]));

  const lastActivityByProject = new Map<string, (typeof activity)[number]>();
  for (const row of activity) {
    if (!lastActivityByProject.has(row.project_id)) {
      lastActivityByProject.set(row.project_id, row);
    }
  }

  const cards: ProjectCardData[] = projects.map((project) => {
    const currentGoal =
      currentGoals.find((g) => g.project_id === project.id) ?? null;
    const goalTasks = currentGoal
      ? tasks.filter((t) => t.goal_id === currentGoal.id)
      : [];
    const last = lastActivityByProject.get(project.id);
    return {
      project,
      currentGoal,
      total: goalTasks.length,
      outstanding: goalTasks.filter((t) => t.status !== "done").length,
      lastActivity: last
        ? {
            at: last.created_at,
            profile: last.actor ? (profiles.get(last.actor) ?? null) : null,
          }
        : null,
    };
  });

  const feedRows: ActivityRow[] = activity.slice(0, 25).map((row) => ({
    ...row,
    actor_profile: row.actor ? (profiles.get(row.actor) ?? null) : null,
  }));
  const projectNames = new Map(projects.map((p) => [p.id, p.name]));

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-8 p-4 pb-12">
      <DashboardRefresher />

      <div className="flex items-center justify-between">
        <h1 className="font-serif text-xl text-primary">Projects</h1>
        <NewProjectSheet userId={user!.id} />
      </div>

      {cards.length === 0 ? (
        <EmptyState
          title="No projects yet"
          hint="Create the first one, or run the seed script."
        />
      ) : (
        <PipelineList cards={cards} />
      )}

      <section>
        <h2 className="mb-3 px-1 font-serif text-base text-primary">
          Recent activity
        </h2>
        <ActivityFeed
          rows={feedRows}
          currentUserId={user!.id}
          projectNames={projectNames}
        />
      </section>
    </main>
  );
}
