import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Gift, Check, Clock, Sparkles, Trophy } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import BottomNavBar from "@/components/BottomNavBar";
import { useEventProgress } from "@/hooks/useEventProgress";
import type { EventRow, ProgressRow } from "@/hooks/useEventProgress";

const formatCountdown = (expiresAt: string | null) => {
  if (!expiresAt) return "No deadline";
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return "Expired";
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
};

const Events = () => {
  const navigate = useNavigate();
  const { events, progress, userId, loading, refetch } = useEventProgress();
  // Tracks events whose claim has been initiated but not yet confirmed as
  // `completed` via realtime. Used for optimistic disabling of the button.
  const [pendingClaims, setPendingClaims] = useState<Set<string>>(new Set());
  const [, force] = useState(0);

  useEffect(() => {
    const t = setInterval(() => force((x) => x + 1), 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!loading && !userId) navigate("/auth");
  }, [loading, userId, navigate]);

  // Clear pending lock once realtime confirms the reward as completed.
  useEffect(() => {
    setPendingClaims((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Set(prev);
      for (const id of prev) {
        if (progress[id]?.status === "completed") {
          next.delete(id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [progress]);

  const handleClaim = async (eventId: string) => {
    if (pendingClaims.has(eventId)) return;
    // Optimistically lock the button immediately
    setPendingClaims((prev) => new Set(prev).add(eventId));
    try {
      const { data, error } = await supabase.rpc("claim_event_reward", { p_event_id: eventId });
      if (error) throw error;
      const result = data as any;
      toast({
        title: "🎉 Reward Claimed!",
        description: `+$${Number(result?.reward || 0).toFixed(2)} added to your balance`,
      });
      // Trigger a refetch as a safety net in case realtime is delayed.
      // The pending lock will be released by the effect above once
      // status === 'completed' is observed.
      await refetch();
    } catch (e: any) {
      toast({ title: "Claim failed", description: e.message, variant: "destructive" });
      // Release the lock on failure so the user can retry
      setPendingClaims((prev) => {
        const next = new Set(prev);
        next.delete(eventId);
        return next;
      });
    }
  };



  return (
    <div className="min-h-screen bg-background pb-20">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="container mx-auto max-w-lg px-4 py-3 flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-2 rounded-lg hover:bg-muted">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5" style={{ color: "hsl(45 100% 55%)" }} />
            <h1 className="text-lg font-bold">Rewards Hub</h1>
          </div>
        </div>
      </header>

      <div className="container mx-auto max-w-lg px-4 py-4">
        {/* Dynamic banners (DB-driven) */}
        {events.filter((e) => e.banner_url).length > 0 && (
          <div className="space-y-3 mb-5">
            {events
              .filter((e) => e.banner_url)
              .map((ev) => (
                <button
                  key={`banner-${ev.id}`}
                  onClick={() => ev.slug && navigate(`/events/${ev.slug}`)}
                  className="block w-full overflow-hidden rounded-2xl border border-border bg-card hover:opacity-95 transition-opacity"
                >
                  <img
                    src={ev.banner_url as string}
                    alt={ev.title}
                    className="w-full h-auto object-cover aspect-[16/9]"
                    loading="lazy"
                  />
                </button>
              ))}
          </div>
        )}


        {events.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <Trophy className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p>No active events right now.</p>
            <p className="text-xs mt-1">Check back soon!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {events.map((ev) => {
              const p = progress[ev.id];
              const cur = Math.min(Number(p?.current_value || 0), Number(ev.goal_amount));
              const pct = ev.goal_amount > 0 ? Math.min(100, (cur / Number(ev.goal_amount)) * 100) : 0;
              const status = p?.status || "ongoing";
              const isClaimable = status === "claimable";
              const isCompleted = status === "completed";
              const expired = ev.expires_at && new Date(ev.expires_at).getTime() < Date.now();
              const isPending = pendingClaims.has(ev.id);

              return (
                <div
                  key={ev.id}
                  className="rounded-2xl p-4 border bg-card transition-all"
                  style={{
                    borderColor: isClaimable ? "hsl(45 100% 50%)" : "hsl(var(--border))",
                    boxShadow: isClaimable ? "0 0 24px hsl(45 100% 50% / 0.25)" : "none",
                  }}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-base truncate">{ev.title}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{ev.description}</p>
                    </div>
                    <div
                      className="ml-3 px-2 py-1 rounded-md text-[10px] font-bold whitespace-nowrap"
                      style={{
                        background: "hsl(45 100% 50% / 0.15)",
                        color: "hsl(45 100% 60%)",
                      }}
                    >
                      +${Number(ev.reward_amount).toFixed(2)}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Valid till: {formatCountdown(ev.expires_at)}
                    </span>
                    <span className="font-mono">
                      ${cur.toFixed(2)} / ${Number(ev.goal_amount).toFixed(2)}
                    </span>
                  </div>

                  <Progress
                    value={pct}
                    className="h-2 mb-3"
                  />

                  {isCompleted ? (
                    <div className="flex items-center justify-center gap-2 py-2 rounded-lg bg-green-500/10 text-green-500 font-semibold text-sm">
                      <Check className="h-4 w-4" />
                      Completed
                    </div>
                  ) : (
                    <Button
                      disabled={!isClaimable || expired || isPending}
                      onClick={() => handleClaim(ev.id)}
                      className="w-full font-bold"
                      style={
                        isClaimable && !expired
                          ? {
                              background: "linear-gradient(135deg, hsl(45 100% 55%), hsl(38 100% 50%))",
                              color: "hsl(0 0% 8%)",
                              boxShadow: "0 0 16px hsl(45 100% 50% / 0.4)",
                            }
                          : undefined
                      }
                    >
                      {isPending
                        ? "Claiming..."
                        : expired
                        ? "Expired"
                        : isClaimable
                        ? `Claim $${Number(ev.reward_amount).toFixed(2)}`
                        : `Locked – ${pct.toFixed(0)}%`}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <BottomNavBar />
    </div>
  );
};

export default Events;
