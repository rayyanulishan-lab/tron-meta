import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Check, Clock, Sparkles, Trophy, Wallet, TrendingUp } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import BottomNavBar from "@/components/BottomNavBar";
import { useEventProgress } from "@/hooks/useEventProgress";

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

const EventDetail = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { events, progress, userId, loading } = useEventProgress();
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!loading && !userId) navigate("/auth");
  }, [loading, userId, navigate]);

  const event = useMemo(() => events.find((e) => e.slug === slug), [events, slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground text-sm">
        Loading...
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-3">
        <Trophy className="h-10 w-10 text-muted-foreground/40" />
        <p className="text-muted-foreground">Event not found.</p>
        <Button variant="outline" onClick={() => navigate("/events")}>Back to Rewards Hub</Button>
      </div>
    );
  }

  const p = progress[event.id];
  const isEid = event.theme === "eid-emerald-gold";

  // Depending on the event type, surface the relevant logic.
  const isSDV = event.type === "single_deposit_then_volume";
  const depositTarget = Number(event.goal_amount || 0);
  const volumeTarget = Number(event.secondary_goal_amount || 0);
  const volumeProgress = Number(p?.volume_after_deposit ?? p?.current_value ?? 0);
  const depositDone = !!p?.qualifying_deposit_at;
  const volumePct = volumeTarget > 0 ? Math.min(100, (volumeProgress / volumeTarget) * 100) : 0;
  const status = p?.status || "ongoing";
  const isClaimable = status === "claimable";
  const isCompleted = status === "completed";
  const expired = event.expires_at && new Date(event.expires_at).getTime() < Date.now();

  const handleClaim = async () => {
    if (!isClaimable || claiming) return;
    setClaiming(true);
    try {
      const { data, error } = await supabase.rpc("claim_event_reward", { p_event_id: event.id });
      if (error) throw error;
      const result = data as any;
      toast({
        title: "🎉 Reward Claimed!",
        description: `+$${Number(result?.reward || 0).toFixed(2)} added to your balance`,
      });
    } catch (e: any) {
      toast({ title: "Claim failed", description: e.message, variant: "destructive" });
    } finally {
      setClaiming(false);
    }
  };

  // EID theme colors (emerald + gold). Falls back to default dark gold scheme otherwise.
  const palette = isEid
    ? {
        bg: "linear-gradient(180deg, hsl(160 60% 6%) 0%, hsl(155 50% 4%) 100%)",
        cardBg: "hsl(158 50% 8%)",
        cardBorder: "hsl(155 40% 18%)",
        accent: "hsl(45 90% 55%)", // gold
        accentSoft: "hsl(45 90% 55% / 0.15)",
        emerald: "hsl(155 70% 38%)",
        emeraldGlow: "hsl(155 80% 45%)",
      }
    : {
        bg: "hsl(var(--background))",
        cardBg: "hsl(var(--card))",
        cardBorder: "hsl(var(--border))",
        accent: "hsl(45 100% 55%)",
        accentSoft: "hsl(45 100% 55% / 0.15)",
        emerald: "hsl(142 70% 45%)",
        emeraldGlow: "hsl(142 80% 50%)",
      };

  return (
    <div className="min-h-screen pb-24" style={{ background: palette.bg }}>
      <header
        className="sticky top-0 z-40 backdrop-blur-md"
        style={{
          background: isEid ? "hsl(160 60% 6% / 0.85)" : "hsl(var(--background) / 0.95)",
          borderBottom: `1px solid ${palette.cardBorder}`,
        }}
      >
        <div className="container mx-auto max-w-lg px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 rounded-lg hover:bg-white/5"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5 text-white" />
          </button>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" style={{ color: palette.accent }} />
            <h1 className="text-lg font-bold text-white">{event.title}</h1>
          </div>
        </div>
      </header>

      <div className="container mx-auto max-w-lg px-4 py-4 space-y-5">
        {/* Reward card */}
        <div
          className="rounded-2xl p-5 relative overflow-hidden"
          style={{
            background: palette.cardBg,
            border: `1px solid ${palette.cardBorder}`,
            boxShadow: isEid ? `0 0 32px ${palette.accent}33` : undefined,
          }}
        >
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs uppercase tracking-wider mb-1" style={{ color: palette.accent }}>
                Exclusive Reward
              </p>
              <h2 className="text-3xl font-extrabold text-white">
                ${Number(event.reward_amount).toFixed(2)}
              </h2>
              <p className="text-sm text-white/70 mt-2 leading-relaxed">{event.description}</p>
            </div>
            <Trophy className="h-10 w-10" style={{ color: palette.accent }} />
          </div>
          <div className="flex items-center gap-2 mt-3 text-xs text-white/60">
            <Clock className="h-3 w-3" />
            <span>Ends in: {formatCountdown(event.expires_at)}</span>
          </div>
        </div>

        {/* Steps (SDV-specific) */}
        {isSDV && (
          <div className="space-y-3">
            {/* Step 1 */}
            <div
              className="rounded-2xl p-4"
              style={{
                background: palette.cardBg,
                border: `1px solid ${depositDone ? palette.emerald : palette.cardBorder}`,
              }}
            >
              <div className="flex items-start gap-3">
                <div
                  className="h-9 w-9 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    background: depositDone ? palette.emerald : "hsl(0 0% 100% / 0.06)",
                    color: depositDone ? "#0a0a0a" : palette.accent,
                  }}
                >
                  {depositDone ? <Check className="h-5 w-5" /> : <Wallet className="h-5 w-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center">
                    <h3 className="font-semibold text-white">
                      Step 1 · Single ${depositTarget.toFixed(0)} Binance Direct deposit
                    </h3>
                  </div>
                  <p className="text-xs text-white/60 mt-1">
                    Cumulative deposits don't count — one transaction must meet the full ${depositTarget.toFixed(0)} threshold.
                  </p>
                  <p
                    className="text-xs mt-2 font-semibold"
                    style={{ color: depositDone ? palette.emeraldGlow : palette.accent }}
                  >
                    {depositDone
                      ? `✓ Completed on ${new Date(p!.qualifying_deposit_at as string).toLocaleString()}`
                      : "Pending"}
                  </p>
                </div>
              </div>
            </div>

            {/* Step 2 */}
            <div
              className="rounded-2xl p-4"
              style={{
                background: palette.cardBg,
                border: `1px solid ${isClaimable || isCompleted ? palette.emerald : palette.cardBorder}`,
              }}
            >
              <div className="flex items-start gap-3 mb-3">
                <div
                  className="h-9 w-9 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    background: isClaimable || isCompleted ? palette.emerald : "hsl(0 0% 100% / 0.06)",
                    color: isClaimable || isCompleted ? "#0a0a0a" : palette.accent,
                  }}
                >
                  {isClaimable || isCompleted ? <Check className="h-5 w-5" /> : <TrendingUp className="h-5 w-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-white">
                    Step 2 · Trade ${volumeTarget.toFixed(0)} bot volume
                  </h3>
                  <p className="text-xs text-white/60 mt-1">
                    Only AI trades placed <span className="text-white/80 font-medium">after</span> your qualifying deposit count.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-white/70 mb-1.5 font-mono">
                <span>${volumeProgress.toFixed(2)}</span>
                <span>${volumeTarget.toFixed(2)}</span>
              </div>
              <Progress value={depositDone ? volumePct : 0} className="h-2.5" />
              {!depositDone && (
                <p className="text-[11px] text-white/40 mt-2">
                  Complete Step 1 to start tracking volume.
                </p>
              )}
              {depositDone && (isClaimable || isCompleted) && (
                <p
                  className="text-xs mt-2 font-semibold"
                  style={{ color: palette.emeraldGlow }}
                >
                  ✓ Completed
                </p>
              )}
            </div>
          </div>
        )}

        {/* Claim button */}
        {isCompleted ? (
          <div
            className="flex items-center justify-center gap-2 py-3 rounded-xl font-semibold"
            style={{
              background: `${palette.emerald}22`,
              color: palette.emeraldGlow,
              border: `1px solid ${palette.emerald}55`,
            }}
          >
            <Check className="h-5 w-5" />
            Reward Claimed
          </div>
        ) : (
          <Button
            disabled={!isClaimable || !!expired || claiming}
            onClick={handleClaim}
            className="w-full h-12 font-bold text-base"
            style={
              isClaimable && !expired
                ? {
                    background: `linear-gradient(135deg, ${palette.accent}, hsl(38 100% 50%))`,
                    color: "hsl(0 0% 8%)",
                    boxShadow: `0 0 24px ${palette.accent}66`,
                  }
                : undefined
            }
          >
            {claiming
              ? "Claiming..."
              : expired
              ? "Expired"
              : isClaimable
              ? `Claim $${Number(event.reward_amount).toFixed(2)}`
              : "Locked"}
          </Button>
        )}
      </div>

      <BottomNavBar />
    </div>
  );
};

export default EventDetail;
