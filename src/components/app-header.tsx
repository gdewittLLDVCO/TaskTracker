"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createClient } from "@/lib/supabase/client";
import { APP_NAME } from "@/lib/config";
import type { Tables } from "@/lib/database.types";

export function AppHeader({ profile }: { profile: Tables<"profiles"> | null }) {
  const router = useRouter();
  const initial = profile?.full_name?.[0]?.toUpperCase() ?? "?";

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-4">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="font-serif text-sm font-bold uppercase tracking-[2.5px] text-primary">
            Longleaf
          </span>
          <span className="text-sm text-muted-foreground">
            {APP_NAME.replace(/^Longleaf\s*/, "")}
          </span>
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Account menu"
              className="flex size-9 items-center justify-center rounded-full text-sm font-medium text-primary-foreground"
              style={{ backgroundColor: profile?.avatar_color ?? "#4A6B7A" }}
            >
              {initial}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44">
            <div className="px-2 py-1.5">
              <p className="text-sm font-medium">{profile?.full_name ?? "Unknown"}</p>
              <p className="text-xs text-muted-foreground capitalize">
                {profile?.role}
              </p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={signOut}>Sign out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
