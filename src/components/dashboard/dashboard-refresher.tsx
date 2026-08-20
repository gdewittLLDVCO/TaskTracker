"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Coarse dashboard realtime: every meaningful mutation writes an activity row,
 * so one subscription + debounced router.refresh() keeps the whole page fresh
 * without any client cache. Also refetches on tab wake (missed events while
 * the socket was asleep).
 */
export function DashboardRefresher() {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = createClient();

    const refresh = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 1000);
    };

    const channel = supabase
      .channel("dashboard-activity")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "activity" },
        refresh,
      )
      .subscribe();

    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(channel);
    };
  }, [router]);

  return null;
}
