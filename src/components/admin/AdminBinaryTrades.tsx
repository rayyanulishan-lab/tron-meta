import { useCallback, useEffect, useState } from "react";
import { adminCall } from "@/lib/adminApi";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Loader2, RefreshCw, Save } from "lucide-react";

interface Row {
  id: string;
  coin_symbol: string;
  direction: "HIGHER" | "LOWER";
  amount: number;
  duration_seconds: number;
  payout_rate: number;
  entry_price: number;
  exit_price: number | null;
  status: "pending" | "win" | "loss" | "tie";
  payout_amount: number;
  is_demo: boolean;
  created_at: string;
  profile: { uid: string | null; email: string | null; username: string | null; full_name: string | null } | null;
}

interface Totals { volume: number; wins: number; losses: number; pending: number; house: number }

type Scope = "real" | "demo" | "all";
type OtcMode = "high_profit" | "high_loss" | "unpredictable";

const MODES: Array<{ id: OtcMode; label: string }> = [
  { id: "high_profit", label: "High Profit" },
  { id: "high_loss", label: "High Loss" },
  { id: "unpredictable", label: "Unpredictable" },
];

const modeLabel = (mode: OtcMode, profitWins: number, lossWins: number) =>
  mode === "high_profit"
    ? `Traders win about ${profitWins} of every 10 expiries`
    : mode === "high_loss"
    ? `Traders win about ${lossWins} of every 10 expiries`
    : "Pure market — results follow the chart only";

const usd = (n: number) => `$${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const AdminBinaryTrades = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [totals, setTotals] = useState<Totals>({ volume: 0, wins: 0, losses: 0, pending: 0, house: 0 });
  const [filter, setFilter] = useState<"" | "pending" | "win" | "loss" | "tie">("");
  const [scope, setScope] = useState<Scope>("real");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [payout, setPayout] = useState("85");
  const [saving, setSaving] = useState(false);
  const [otcMode, setOtcMode] = useState<OtcMode>("unpredictable");
  const [ratioProfit, setRatioProfit] = useState(8);
  const [ratioLoss, setRatioLoss] = useState(3);
  const [savingMode, setSavingMode] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminCall("binary_trades", { status: filter, search, scope });
      setRows(res.rows ?? []);
      setTotals(res.totals ?? { volume: 0, wins: 0, losses: 0, pending: 0, house: 0 });
      if (res.payout_rate) setPayout(String(res.payout_rate));
      if (res.otc_mode) setOtcMode(res.otc_mode as OtcMode);
      if (res.win_ratio_profit) setRatioProfit(Number(res.win_ratio_profit));
      if (res.win_ratio_loss) setRatioLoss(Number(res.win_ratio_loss));
    } finally {
      setLoading(false);
    }
  }, [filter, search, scope]);

  useEffect(() => { void load(); }, [filter, scope]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveMode = async (next: OtcMode) => {
    const prev = otcMode;
    setOtcMode(next);
    setSavingMode(true);
    try {
      await adminCall("set_binary_otc_mode", { mode: next });
      toast({ title: "Market mode updated", description: modeLabel(next, ratioProfit, ratioLoss) });
    } catch (e: any) {
      setOtcMode(prev);
      toast({ title: "Could not update mode", description: e.message, variant: "destructive" });
    } finally {
      setSavingMode(false);
    }
  };

  const saveRatio = async (mode: "high_profit" | "high_loss", wins: number) => {
    if (mode === "high_profit") setRatioProfit(wins); else setRatioLoss(wins);
    try {
      await adminCall("set_binary_win_ratio", { mode, wins });
      toast({ title: "Win ratio updated", description: `${wins} wins out of every 10 trades` });
    } catch (e: any) {
      toast({ title: "Could not update ratio", description: e.message, variant: "destructive" });
    }
  };

  const savePayout = async () => {
    setSaving(true);
    try {
      await adminCall("set_binary_payout", { rate: Number(payout) });
      toast({ title: "Payout updated", description: `New trades pay ${payout}% profit on a win` });
    } catch (e: any) {
      toast({ title: "Could not update payout", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(["real", "demo", "all"] as const).map((s) => (
          <Button key={s} size="sm" variant={scope === s ? "default" : "outline"} onClick={() => setScope(s)}>
            {s === "real" ? "Real balance only" : s === "demo" ? "Demo only" : "All trades"}
          </Button>
        ))}
        <span className="text-xs text-muted-foreground">
          Staked volume and platform net always count real-balance trades only.
        </span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card className="p-4"><div className="text-xs text-muted-foreground">Total staked (real)</div><div className="text-xl font-bold">{usd(totals.volume)}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">Platform net (real)</div><div className={`text-xl font-bold ${totals.house >= 0 ? "text-emerald-500" : "text-red-500"}`}>{usd(totals.house)}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">Wins</div><div className="text-xl font-bold">{totals.wins}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">Losses</div><div className="text-xl font-bold">{totals.losses}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">Running</div><div className="text-xl font-bold">{totals.pending}</div></Card>
      </div>

      <Card className="flex flex-wrap items-end gap-3 p-4">
        <div>
          <div className="mb-1 text-xs text-muted-foreground">Win payout (%)</div>
          <Input value={payout} onChange={(e) => setPayout(e.target.value.replace(/[^0-9.]/g, ""))} className="h-9 w-32" />
        </div>
        <Button size="sm" onClick={savePayout} disabled={saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save payout
        </Button>
        <div className="text-xs text-muted-foreground">
          The chart is identical for every user and every device — no open position can move it.
        </div>
      </Card>

      <Card className="space-y-4 p-4">
        <div>
          <div className="text-sm font-semibold">Market mode</div>
          <div className="text-xs text-muted-foreground">{modeLabel(otcMode, ratioProfit, ratioLoss)}</div>
        </div>

        <div className="flex flex-wrap gap-2">
          {MODES.map((m) => (
            <Button
              key={m.id}
              size="sm"
              disabled={savingMode}
              variant={otcMode === m.id ? "default" : "outline"}
              onClick={() => void saveMode(m.id)}
            >
              {m.label}
            </Button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className={otcMode === "high_profit" ? "" : "opacity-50"}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">High Profit — wins per 10 trades</span>
              <span className="font-semibold">{ratioProfit} / 10</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={ratioProfit}
              onChange={(e) => setRatioProfit(Number(e.target.value))}
              onMouseUp={(e) => void saveRatio("high_profit", Number((e.target as HTMLInputElement).value))}
              onTouchEnd={(e) => void saveRatio("high_profit", Number((e.target as HTMLInputElement).value))}
              className="w-full accent-emerald-500"
            />
          </div>

          <div className={otcMode === "high_loss" ? "" : "opacity-50"}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">High Loss — wins per 10 trades</span>
              <span className="font-semibold">{ratioLoss} / 10</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={ratioLoss}
              onChange={(e) => setRatioLoss(Number(e.target.value))}
              onMouseUp={(e) => void saveRatio("high_loss", Number((e.target as HTMLInputElement).value))}
              onTouchEnd={(e) => void saveRatio("high_loss", Number((e.target as HTMLInputElement).value))}
              className="w-full accent-red-500"
            />
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        {(["", "pending", "win", "loss", "tie"] as const).map((f) => (
          <Button key={f || "all"} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>
            {f === "" ? "All" : f}
          </Button>
        ))}
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void load(); }}
          placeholder="Search UID, email, username, coin"
          className="h-9 max-w-xs"
        />
        <Button size="sm" variant="outline" onClick={() => void load()}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        </Button>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              {["User", "UID", "Account", "Coin", "Direction", "Stake", "Expiry", "Entry", "Exit", "Result", "Payout", "Date"].map((h) => (
                <th key={h} className="whitespace-nowrap px-3 py-2 text-left">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={12} className="py-8 text-center text-muted-foreground">{loading ? "Loading…" : "No binary trades yet"}</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-border/50">
                <td className="whitespace-nowrap px-3 py-2">
                  <div className="font-medium">{r.profile?.username || r.profile?.full_name || "—"}</div>
                  <div className="text-xs text-muted-foreground">{r.profile?.email ?? "—"}</div>
                </td>
                <td className="px-3 py-2 font-mono text-xs">{r.profile?.uid ?? "—"}</td>
                <td className="px-3 py-2">
                  <Badge variant={r.is_demo ? "secondary" : "default"}>{r.is_demo ? "Demo" : "Real"}</Badge>
                </td>
                <td className="px-3 py-2">{r.coin_symbol}</td>
                <td className="px-3 py-2">
                  <Badge className={r.direction === "HIGHER" ? "bg-emerald-600 hover:bg-emerald-600" : "bg-red-600 hover:bg-red-600"}>{r.direction}</Badge>
                </td>
                <td className="px-3 py-2 tabular-nums">{usd(r.amount)}</td>
                <td className="px-3 py-2 tabular-nums">{r.duration_seconds}s</td>
                <td className="px-3 py-2 tabular-nums">{Number(r.entry_price).toLocaleString("en-US", { maximumFractionDigits: 6 })}</td>
                <td className="px-3 py-2 tabular-nums">{r.exit_price ? Number(r.exit_price).toLocaleString("en-US", { maximumFractionDigits: 6 }) : "—"}</td>
                <td className="px-3 py-2 text-xs uppercase">{r.status}</td>
                <td className="px-3 py-2 tabular-nums">{usd(r.payout_amount)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-xs">{new Date(r.created_at).toLocaleString("en-GB")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
};

export default AdminBinaryTrades;
