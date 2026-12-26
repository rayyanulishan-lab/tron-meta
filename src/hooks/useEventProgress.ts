import { useEffect, useRef, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface EventRow {
  id: string;
  title: string;
  description: string;
  type: string;
  goal_amount: number;
  reward_amount: number;
  is_active: boolean;
  expires_at: string | null;
  banner_url?: string | null;
  slug?: string | null;
  theme?: string | null;
  secondary_goal_amount?: number | null;
}

export interface ProgressRow {
  event_id: string;
  current_value: number;
  status: "ongoing" | "claimable" | "completed";
  qualifying_deposit_at?: string | null;
  volume_after_deposit?: number | null;
}

interface UseEventProgressResult {
  events: EventRow[];
  progress: Record<string, ProgressRow>;
  userId: string | null;
  loading: boolean;
  refetch: () => Promise<void>;
}

/**
 * Subscribes to events + user_event_progress changes and keeps state in sync
 * without page refresh. Filters to active events only.
 */
export const useEventProgress = (): UseEventProgressResult => {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [progress, setProgress] = useState<Record<string, ProgressRow>>({});
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const uidRef = useRef<string | null>(null);

  const loadAll = useCallback(async (uid: string) => {
    const [{ data: ev }, { data: pr }] = await Promise.all([
      supabase
        .from("events")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false }),
      supabase
        .from("user_event_progress")
        .select("event_id,current_value,status,qualifying_deposit_at,volume_after_deposit")
        .eq("user_id", uid),
    ]);
    setEvents((ev as EventRow[]) || []);
    const map: Record<string, ProgressRow> = {};
    (pr || []).forEach((p: any) => (map[p.event_id] = p));
    setProgress(map);
  }, []);

  const refetch = useCallback(async () => {
    if (uidRef.current) await loadAll(uidRef.current);
  }, [loadAll]);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (cancelled) return;
      if (!user) {
        setLoading(false);
        return;
      }
      uidRef.current = user.id;
      setUserId(user.id);
      await loadAll(user.id);
      setLoading(false);

      channel = supabase
        .channel(`events-progress-${user.id}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "events" },
          () => loadAll(user.id)
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "user_event_progress",
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            const row = (payload.new || payload.old) as ProgressRow | undefined;
            if (!row?.event_id) {
              loadAll(user.id);
              return;
            }
            if (payload.eventType === "DELETE") {
              setProgress((prev) => {
                const next = { ...prev };
                delete next[row.event_id];
                return next;
              });
            } else {
              const newRow = payload.new as ProgressRow;
              setProgress((prev) => ({ ...prev, [newRow.event_id]: newRow }));
            }
          }
        )
        .subscribe();
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [loadAll]);

  return { events, progress, userId, loading, refetch };
};
