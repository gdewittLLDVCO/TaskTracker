import { UserChip } from "@/components/shared/user-chip";
import { RelativeTime } from "@/components/shared/relative-time";
import { renderActor, type ActivityRow } from "@/lib/activity";
import { dayLabel } from "@/lib/format";

export function ActivityFeed({
  rows,
  currentUserId,
  projectNames,
  showProject = true,
}: {
  rows: ActivityRow[];
  currentUserId: string;
  /** id -> name, for the "· 2151 SC 61" suffix on the dashboard feed */
  projectNames?: Map<string, string>;
  showProject?: boolean;
}) {
  if (rows.length === 0) {
    return (
      <p className="px-1 text-sm text-muted-foreground">No activity yet.</p>
    );
  }

  // Group into day buckets, newest first (rows arrive sorted desc).
  const groups: { label: string; items: ActivityRow[] }[] = [];
  for (const row of rows) {
    const label = dayLabel(row.created_at);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(row);
    else groups.push({ label, items: [row] });
  }

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="mb-1.5 px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {group.label}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((row) => (
              <li
                key={row.id}
                className="flex items-start gap-2.5 rounded-lg px-1 py-1.5"
              >
                <UserChip profile={row.actor_profile} size="sm" />
                <p className="min-w-0 flex-1 text-sm leading-snug text-foreground">
                  <strong>{renderActor(row, currentUserId)}</strong>{" "}
                  {row.summary}
                  {showProject && projectNames?.has(row.project_id) && (
                    <span className="text-muted-foreground">
                      {" · "}
                      {projectNames.get(row.project_id)}
                    </span>
                  )}
                </p>
                <RelativeTime
                  iso={row.created_at}
                  className="shrink-0 pt-0.5 text-xs text-muted-foreground"
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
