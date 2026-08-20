import type { Tables } from "@/lib/database.types";

type MiniProfile = Pick<Tables<"profiles">, "full_name" | "avatar_color">;

export function UserChip({
  profile,
  size = "md",
}: {
  profile: MiniProfile | null | undefined;
  size?: "sm" | "md";
}) {
  const initial = profile?.full_name?.[0]?.toUpperCase() ?? "?";
  return (
    <span
      aria-label={profile?.full_name ?? "Unknown"}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-medium text-primary-foreground ${
        size === "sm" ? "size-5 text-[10px]" : "size-7 text-xs"
      }`}
      style={{ backgroundColor: profile?.avatar_color ?? "#8A8378" }}
    >
      {initial}
    </span>
  );
}
