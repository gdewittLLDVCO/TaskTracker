"use client";

import { useEffect, useRef } from "react";
import type {
  RealtimeChannel,
  RealtimePostgresChangesPayload,
} from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/database.types";

export type RowPayload<T extends Record<string, unknown>> =
  RealtimePostgresChangesPayload<T>;

export type PresencePeer = {
  user_id: string;
  name: string;
  editing_note: boolean;
};

type Handlers = {
  onTask?: (p: RowPayload<Tables<"tasks">>) => void;
  onGoal?: (p: RowPayload<Tables<"goals">>) => void;
  onFile?: (p: RowPayload<Tables<"files">>) => void;
  onVoiceNote?: (p: RowPayload<Tables<"voice_notes">>) => void;
  onNote?: (p: RowPayload<Tables<"notes">>) => void;
  onProject?: (p: RowPayload<Tables<"projects">>) => void;
  /** Everyone else on this project page right now (self excluded). */
  onPresence?: (peers: PresencePeer[]) => void;
  /** Tab woke up — the socket may have missed events; refetch. */
  onResync?: () => void;
};

/**
 * One channel per project page: postgres_changes for every table the page
 * shows (filtered to this project) + presence. Returns a presence tracker the
 * notes editor uses for "Josh is editing…".
 */
export function useProjectChannel(
  projectId: string,
  me: { id: string; name: string },
  handlers: Handlers,
) {
  // Handlers live in a ref so the subscription effect doesn't churn per render.
  const handlersRef = useRef(handlers);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const editingRef = useRef(false);
  const meRef = useRef(me);
  useEffect(() => {
    handlersRef.current = handlers;
    meRef.current = me;
  });

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;
    let channel: RealtimeChannel | null = null;

    async function connect() {
      // Private channels authorize against realtime.messages RLS — the
      // socket needs the user token before subscribing.
      await supabase.realtime.setAuth();
      if (cancelled) return;

      const table = (name: string, filter: string) => ({
        event: "*" as const,
        schema: "public",
        table: name,
        filter,
      });
      const byProject = `project_id=eq.${projectId}`;

      channel = supabase
        .channel(`project:${projectId}`, {
          config: { presence: { key: meRef.current.id }, private: true },
        })
        .on("postgres_changes", table("tasks", byProject), (p) =>
          handlersRef.current.onTask?.(p as RowPayload<Tables<"tasks">>),
        )
        .on("postgres_changes", table("goals", byProject), (p) =>
          handlersRef.current.onGoal?.(p as RowPayload<Tables<"goals">>),
        )
        .on("postgres_changes", table("files", byProject), (p) =>
          handlersRef.current.onFile?.(p as RowPayload<Tables<"files">>),
        )
        .on("postgres_changes", table("voice_notes", byProject), (p) =>
          handlersRef.current.onVoiceNote?.(
            p as RowPayload<Tables<"voice_notes">>,
          ),
        )
        .on("postgres_changes", table("notes", byProject), (p) =>
          handlersRef.current.onNote?.(p as RowPayload<Tables<"notes">>),
        )
        .on("postgres_changes", table("projects", `id=eq.${projectId}`), (p) =>
          handlersRef.current.onProject?.(p as RowPayload<Tables<"projects">>),
        )
        .on("presence", { event: "sync" }, () => {
          if (!channel) return;
          const state = channel.presenceState<PresencePeer>();
          const peers = Object.values(state)
            .flat()
            .filter((peer) => peer.user_id !== meRef.current.id);
          handlersRef.current.onPresence?.(peers);
        })
        .subscribe((status) => {
          if (status === "SUBSCRIBED" && channel) {
            channel.track({
              user_id: meRef.current.id,
              name: meRef.current.name,
              editing_note: editingRef.current,
            } satisfies PresencePeer);
          }
        });
      channelRef.current = channel;
    }

    connect();

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        handlersRef.current.onResync?.();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      if (channel) supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [projectId]);

  function trackEditingNote(editing: boolean) {
    editingRef.current = editing;
    channelRef.current?.track({
      user_id: meRef.current.id,
      name: meRef.current.name,
      editing_note: editing,
    } satisfies PresencePeer);
  }

  return { trackEditingNote };
}
