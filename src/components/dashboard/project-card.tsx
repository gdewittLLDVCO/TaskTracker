import Link from "next/link";
import { PhaseBadge } from "@/components/dashboard/phase-badge";
import { UserChip } from "@/components/shared/user-chip";
import { RelativeTime } from "@/components/shared/relative-time";
import type { Tables } from "@/lib/database.types";

export type ProjectCardData = {
  project: Tables<"projects">;
  currentGoal: Tables<"goals"> | null;
  outstanding: number;
  total: number;
  lastActivity: {
    at: string;
    profile: Pick<Tables<"profiles">, "full_name" | "avatar_color"> | null;
  } | null;
};

export function ProjectCard({ data }: { data: ProjectCardData }) {
  const { project, currentGoal, outstanding, total, lastActivity } = data;
  const done = total - outstanding;

  return (
    <Link
      href={`/projects/${project.id}`}
      className="block rounded-xl bg-card p-4 shadow-card transition-shadow hover:shadow-sheet/40 active:opacity-90"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-medium text-foreground">{project.name}</h3>
        <PhaseBadge phase={project.phase} />
      </div>

      <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
        <span className="size-1.5 shrink-0 rounded-full bg-gold" />
        {currentGoal ? currentGoal.title : "No current goal"}
      </p>

      {total > 0 && (
        <div className="mt-3">
          <div className="h-1 overflow-hidden rounded-full bg-surface-sunken">
            <div
              className="h-full rounded-full bg-status-done transition-[width]"
              style={{ width: `${total ? (done / total) * 100 : 0}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {outstanding === 0
              ? `All ${total} items done`
              : `${outstanding} of ${total} items outstanding`}
          </p>
        </div>
      )}

      {lastActivity && (
        <div className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <UserChip profile={lastActivity.profile} size="sm" />
          <RelativeTime iso={lastActivity.at} />
        </div>
      )}
    </Link>
  );
}
