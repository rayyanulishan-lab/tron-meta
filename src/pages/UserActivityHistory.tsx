import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import {
  Activity,
  TrendingUp,
  TrendingDown,
  DollarSign,
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  Bot,
  Timer,
  ShieldCheck,
  Users,
  Landmark,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import BottomNavBar from "@/components/BottomNavBar";

type Category =
  | "all"
  | "deposit"
  | "withdraw"
  | "spot"
  | "ai"
  | "binary"
  | "investment"
  | "referral"
  | "verification"
  | "other";

interface TimelineItem {
  id: string;
  demo?: boolean;
  category: Category;
  label: string;
  description: string;
  amount: number | null;
  signed: boolean;
  positive: boolean;
  timestamp: string;
}

const CATEGORIES: { key: Category; label: string }[] = [
  { key: "all", label: "All" },
  { key: "deposit", label: "Deposits" },
  { key: "withdraw", label: "Withdrawals" },
  { key: "spot", label: "Spot" },
  { key: "ai", label: "AI Trade" },
  { key: "binary", label: "Binary" },
  { key: "investment", label: "Investments" },
  { key: "referral", label: "Referral" },
  { key: "verification", label: "Verification" },
  { key: "other", label: "Other" },
];

// Maximum retention shown in history: 1 month
const MAX_DAYS = 30;

const money = (v: number) =>
  Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function UserActivityHistory() {
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<"today" | "7days" | "30days">("30days");
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get("tab") || "all") as Category;
  const [category, setCategory] = useState<Category>(
    CATEGORIES.some((c) => c.key === initialTab) ? initialTab : "all"
  );
  const [binMode, setBinMode] = useState<"live" | "demo">("live");
  const { toast } = useToast();
  const navigate = useNavigate();

  const selectCategory = (key: Category) => {
    setCategory(key);
    setSearchParams(key === "all" ? {} : { tab: key }, { replace: true });
  };

  const fetchAll = async (days: number) => {
    try {
      setLoading(true);
      const start = new Date();
      start.setDate(start.getDate() - Math.min(days, MAX_DAYS));
      const startISO = start.toISOString();

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setItems([]);
        return;
      }

      const db = supabase as any;
      const [logsRes, botRes, spotRes, depRes, witRes, binRes, invRes, refRes, kycRes] = await Promise.all([
        db
          .from("user_activity_logs")
          .select("*")
          .eq("user_id", user.id)
          .gte("timestamp", startISO)
          .order("timestamp", { ascending: false }),
        db
          .from("bot_trades")
          .select("id,amount,coin_symbol,direction,status,profit_amount,net_profit,fee_amount,resolved_at,trade_time,created_at")
          .eq("user_id", user.id)
          .eq("status", "completed")
          .gte("resolved_at", startISO)
          .order("resolved_at", { ascending: false }),
        db
          .from("spot_trades")
          .select("id,trade_type,coin_symbol,price,quantity,total_usdt,created_at")
          .eq("user_id", user.id)
          .gte("created_at", startISO)
          .order("created_at", { ascending: false }),
        db
          .from("deposits")
          .select("id,amount,status,platform,transaction_hash,created_at,approved_at")
          .eq("user_id", user.id)
          .gte("created_at", startISO)
          .order("created_at", { ascending: false }),
        db
          .from("withdrawals")
          .select("id,amount,status,platform,wallet_address,created_at,processed_at")
          .eq("user_id", user.id)
          .gte("created_at", startISO)
          .order("created_at", { ascending: false }),
        db
          .from("binary_trades")
          .select("id,coin_symbol,direction,amount,payout_amount,status,is_demo,duration_seconds,settled_at,placed_at,created_at")
          .eq("user_id", user.id)
          .gte("created_at", startISO)
          .order("created_at", { ascending: false }),
        db
          .from("investments")
          .select("id,amount,tier_name,status,total_earned,start_time,created_at")
          .eq("user_id", user.id)
          .gte("created_at", startISO)
          .order("created_at", { ascending: false }),
        db
          .from("referral_earnings")
          .select("id,bonus_amount,deposit_amount,created_at")
          .eq("referrer_id", user.id)
          .gte("created_at", startISO)
          .order("created_at", { ascending: false }),
        db
          .from("kyc_submissions")
          .select("id,document_type,status,created_at,reviewed_at")
          .eq("user_id", user.id)
          .gte("created_at", startISO)
          .order("created_at", { ascending: false }),
      ]);

      const out: TimelineItem[] = [];

      (depRes.data || []).forEach((d: any) => {
        out.push({
          id: `dep-${d.id}`,
          category: "deposit",
          label: `DEPOSIT ${String(d.status).toUpperCase()}`,
          description: `${d.platform || "Deposit"}${d.transaction_hash ? ` • TXID ${String(d.transaction_hash).slice(0, 14)}…` : ""}`,
          amount: Number(d.amount),
          signed: d.status === "approved",
          positive: true,
          timestamp: d.approved_at || d.created_at,
        });
      });

      (witRes.data || []).forEach((w: any) => {
        out.push({
          id: `wit-${w.id}`,
          category: "withdraw",
          label: `WITHDRAW ${String(w.status).toUpperCase()}`,
          description: `${w.platform || "Withdrawal"}${w.wallet_address ? ` • ${String(w.wallet_address).slice(0, 10)}…` : ""}`,
          amount: Number(w.amount),
          signed: w.status === "approved",
          positive: false,
          timestamp: w.processed_at || w.created_at,
        });
      });

      (spotRes.data || []).forEach((t: any) => {
        const buy = t.trade_type === "BUY";
        out.push({
          id: `spot-${t.id}`,
          category: "spot",
          label: buy ? "SPOT BUY" : "SPOT SELL",
          description: `${buy ? "Bought" : "Sold"} ${Number(t.quantity).toLocaleString("en-US", { maximumFractionDigits: 8 })} ${t.coin_symbol} @ $${Number(t.price).toLocaleString("en-US", { maximumFractionDigits: 6 })}`,
          amount: Number(t.total_usdt),
          signed: false,
          positive: buy,
          timestamp: t.created_at,
        });
      });

      (botRes.data || []).forEach((t: any) => {
        const net = Number(t.net_profit ?? t.profit_amount ?? 0);
        out.push({
          id: `bot-${t.id}`,
          category: "ai",
          label: net >= 0 ? "AI TRADE PROFIT" : "AI TRADE LOSS",
          description: `${String(t.coin_symbol || "").toUpperCase()}/USDT • ${String(t.direction || "").toUpperCase()} • Stake $${money(Number(t.amount || 0))}`,
          amount: net,
          signed: true,
          positive: net >= 0,
          timestamp: t.resolved_at || t.trade_time || t.created_at,
        });
      });

      (binRes.data || []).forEach((t: any) => {
        const stake = Number(t.amount || 0);
        const payout = Number(t.payout_amount || 0);
        const pending = t.status === "pending";
        const net = payout - stake;
        out.push({
          id: `bin-${t.id}`,
          category: "binary",
          demo: !!t.is_demo,
          label: pending
            ? "BINARY PENDING"
            : t.status === "win" || t.status === "won"
              ? "BINARY WIN"
              : t.status === "loss" || t.status === "lost"
                ? "BINARY LOSS"
                : `BINARY ${String(t.status).toUpperCase()}`,
          description: `${String(t.coin_symbol || "").toUpperCase()} • ${String(t.direction || "").toUpperCase()} • ${t.duration_seconds}s • Stake $${money(stake)}${t.is_demo ? " • DEMO" : ""}`,
          amount: pending ? stake : net,
          signed: !pending,
          positive: net >= 0,
          timestamp: t.settled_at || t.placed_at || t.created_at,
        });
      });

      (invRes.data || []).forEach((i: any) => {
        out.push({
          id: `inv-${i.id}`,
          category: "investment",
          label: `INVESTMENT ${String(i.status).toUpperCase()}`,
          description: `${i.tier_name || "Plan"} • Earned $${money(Number(i.total_earned || 0))}`,
          amount: Number(i.amount),
          signed: false,
          positive: true,
          timestamp: i.start_time || i.created_at,
        });
      });

      (refRes.data || []).forEach((r: any) => {
        out.push({
          id: `ref-${r.id}`,
          category: "referral",
          label: "REFERRAL BONUS",
          description: `Bonus from a referred deposit of $${money(Number(r.deposit_amount || 0))}`,
          amount: Number(r.bonus_amount),
          signed: true,
          positive: true,
          timestamp: r.created_at,
        });
      });

      (kycRes.data || []).forEach((k: any) => {
        out.push({
          id: `kyc-${k.id}`,
          category: "verification",
          label: `ID VERIFICATION ${String(k.status).toUpperCase().replace(/_/g, " ")}`,
          description: `Document: ${String(k.document_type || "").replace(/_/g, " ").toUpperCase()}`,
          amount: null,
          signed: false,
          positive: true,
          timestamp: k.reviewed_at || k.created_at,
        });
      });

      const covered = new Set([
        "bot_trade",
        "spot_buy",
        "spot_sell",
        "deposit",
        "deposit_request",
        "deposit_approved",
        "withdraw",
        "withdraw_approved",
        "withdrawal_cancel",
        "referral_bonus",
        "binary_trade",
      ]);
      (logsRes.data || []).forEach((l: any) => {
        if (covered.has(l.activity_type)) return;
        out.push({
          id: `log-${l.id}`,
          category: "other",
          label: String(l.activity_type).replace(/_/g, " ").toUpperCase(),
          description: l.description,
          amount: l.amount != null ? Number(l.amount) : null,
          signed: false,
          positive: true,
          timestamp: l.timestamp,
        });
      });

      out.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setItems(out);
    } catch (error) {
      console.error("Error fetching history:", error);
      toast({ title: "Error", description: "Failed to fetch history", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const days = range === "today" ? 1 : range === "7days" ? 7 : 30;
    fetchAll(days);

    const channel = supabase
      .channel("history-stream")
      .on("postgres_changes", { event: "*", schema: "public", table: "user_activity_logs" }, () => fetchAll(days))
      .on("postgres_changes", { event: "*", schema: "public", table: "deposits" }, () => fetchAll(days))
      .on("postgres_changes", { event: "*", schema: "public", table: "withdrawals" }, () => fetchAll(days))
      .on("postgres_changes", { event: "*", schema: "public", table: "bot_trades" }, () => fetchAll(days))
      .on("postgres_changes", { event: "*", schema: "public", table: "binary_trades" }, () => fetchAll(days))
      .on("postgres_changes", { event: "*", schema: "public", table: "spot_trades" }, () => fetchAll(days))
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  const visible = useMemo(() => {
    if (category === "all") return items.filter((i) => !i.demo);
    if (category === "binary")
      return items.filter((i) => i.category === "binary" && (binMode === "demo" ? i.demo : !i.demo));
    return items.filter((i) => i.category === category);
  }, [items, category, binMode]);

  const binaryStats = useMemo(() => {
    const rows = visible.filter((i) => i.category === "binary" && i.signed);
    const wins = rows.filter((i) => i.positive && (i.amount ?? 0) > 0).length;
    const net = rows.reduce((s, i) => s + (i.positive ? (i.amount ?? 0) : -(i.amount ?? 0)), 0);
    return { total: rows.length, wins, net };
  }, [visible]);

  const iconFor = (item: TimelineItem) => {
    switch (item.category) {
      case "deposit":
        return <TrendingUp className="h-4 w-4 text-green-500" />;
      case "withdraw":
        return <TrendingDown className="h-4 w-4 text-red-500" />;
      case "spot":
        return item.positive ? (
          <ArrowDownLeft className="h-4 w-4 text-success" />
        ) : (
          <ArrowUpRight className="h-4 w-4 text-destructive" />
        );
      case "ai":
        return <Bot className={`h-4 w-4 ${item.positive ? "text-green-500" : "text-red-500"}`} />;
      case "binary":
        return <Timer className={`h-4 w-4 ${item.positive ? "text-green-500" : "text-red-500"}`} />;
      case "investment":
        return <Landmark className="h-4 w-4 text-blue-500" />;
      case "referral":
        return <Users className="h-4 w-4 text-yellow-500" />;
      case "verification":
        return <ShieldCheck className="h-4 w-4 text-primary" />;
      default:
        return <Activity className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const badgeClass = (item: TimelineItem) => {
    switch (item.category) {
      case "deposit":
        return "bg-green-500/15 text-green-400 border-green-500/20";
      case "withdraw":
        return "bg-red-500/15 text-red-400 border-red-500/20";
      case "spot":
        return item.positive
          ? "bg-success/10 text-success border-success/20"
          : "bg-destructive/10 text-destructive border-destructive/20";
      case "ai":
      case "binary":
        return item.positive
          ? "bg-green-500/15 text-green-400 border-green-500/20"
          : "bg-red-500/15 text-red-400 border-red-500/20";
      case "investment":
        return "bg-blue-500/15 text-blue-400 border-blue-500/20";
      case "referral":
        return "bg-yellow-500/15 text-yellow-400 border-yellow-500/20";
      case "verification":
        return "bg-primary/15 text-primary border-primary/20";
      default:
        return "bg-muted text-muted-foreground border-border";
    }
  };

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="container mx-auto px-4 py-6 max-w-lg">
        <div className="flex items-center gap-3 mb-4">
          <button onClick={() => navigate(-1)} className="p-2 rounded-full hover:bg-muted/60 transition-colors">
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </button>
          <h1 className="text-lg font-bold text-foreground">History</h1>
        </div>

        {/* Category tabs */}
        <div className="flex gap-2 mb-3 overflow-x-auto no-scrollbar -mx-1 px-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              onClick={() => selectCategory(c.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-full whitespace-nowrap border transition-colors ${
                category === c.key
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted/30 text-muted-foreground border-border/50 hover:bg-muted/50"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Time range */}
        <div className="flex gap-2 mb-2">
          {[
            { key: "today", label: "Today" },
            { key: "7days", label: "7 Days" },
            { key: "30days", label: "30 Days" },
          ].map((f) => (
            <button
              key={f.key}
              onClick={() => setRange(f.key as typeof range)}
              className={`px-4 py-2 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                range === f.key
                  ? "bg-primary/15 text-primary"
                  : "bg-muted/30 text-muted-foreground hover:bg-muted/50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <p className="text-[10px] text-muted-foreground mb-4">History is kept for the last 1 month.</p>

        {/* Binary sub-filter + summary */}
        {category === "binary" && (
          <div className="mb-4 rounded-xl border border-border/50 bg-card p-3">
            <div className="flex gap-2">
              {[
                { key: "live", label: "Real funds" },
                { key: "demo", label: "Demo" },
              ].map((m) => (
                <button
                  key={m.key}
                  onClick={() => setBinMode(m.key as "live" | "demo")}
                  className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    binMode === m.key
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted/30 text-muted-foreground hover:bg-muted/50"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-[10px] text-muted-foreground">Trades</p>
                <p className="text-sm font-semibold text-foreground">{binaryStats.total}</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">Wins</p>
                <p className="text-sm font-semibold text-foreground">{binaryStats.wins}</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground">Net P&amp;L</p>
                <p className={`text-sm font-semibold ${binaryStats.net >= 0 ? "text-green-400" : "text-red-400"}`}>
                  {binaryStats.net >= 0 ? "+" : "-"}${money(binaryStats.net)}
                </p>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-16 bg-muted/30 animate-pulse rounded-xl" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground text-sm">
            No records found for this category
          </div>
        ) : (
          <div className="space-y-2">
            {visible.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-3.5 rounded-xl bg-card border border-border/50 hover:border-border transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="shrink-0">{iconFor(item)}</div>
                  <div className="min-w-0">
                    <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 ${badgeClass(item)}`}>
                      {item.label}
                    </Badge>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{item.description}</p>
                  </div>
                </div>
                <div className="text-right shrink-0 ml-2">
                  {item.amount != null && (
                    <p
                      className={`text-sm font-semibold ${
                        item.signed
                          ? item.positive
                            ? "text-green-400"
                            : "text-red-400"
                          : "text-foreground"
                      }`}
                    >
                      {item.signed ? (item.positive ? "+" : "-") : ""}${money(item.amount)}
                    </p>
                  )}
                  <p className="text-[10px] text-muted-foreground">
                    {format(new Date(item.timestamp), "MMM dd, HH:mm")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <BottomNavBar />
    </div>
  );
}
