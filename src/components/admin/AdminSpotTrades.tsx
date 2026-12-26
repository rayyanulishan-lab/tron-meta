import { useCallback, useEffect, useState } from "react";
import { adminCall } from "@/lib/adminApi";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, RefreshCw } from "lucide-react";

interface Row {
  id: string;
  trade_type: "BUY" | "SELL";
  coin_symbol: string;
  coin_name: string;
  price: number;
  quantity: number;
  total_usdt: number;
  fee_amount: number;
  net_usdt: number;
  created_at: string;
  profile: { uid: string | null; email: string | null; username: string | null; full_name: string | null } | null;
}

interface Totals { fees: number; volume: number; buys: number; sells: number }

const usd = (n: number) => `$${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const AdminSpotTrades = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [totals, setTotals] = useState<Totals>({ fees: 0, volume: 0, buys: 0, sells: 0 });
  const [filter, setFilter] = useState<"" | "BUY" | "SELL">("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminCall("spot_trades", { trade_type: filter, search });
      setRows(res.rows ?? []);
      setTotals(res.totals ?? { fees: 0, volume: 0, buys: 0, sells: 0 });
    } finally {
      setLoading(false);
    }
  }, [filter, search]);

  useEffect(() => { void load(); }, [filter]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4"><div className="text-xs text-muted-foreground">Total volume</div><div className="text-xl font-bold">{usd(totals.volume)}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">Fee earnings</div><div className="text-xl font-bold text-emerald-500">{usd(totals.fees)}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">Buy orders</div><div className="text-xl font-bold">{totals.buys}</div></Card>
        <Card className="p-4"><div className="text-xs text-muted-foreground">Sell orders</div><div className="text-xl font-bold">{totals.sells}</div></Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["", "BUY", "SELL"] as const).map((f) => (
          <Button key={f || "all"} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>
            {f === "" ? "All" : f}
          </Button>
        ))}
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void load(); }}
          placeholder="Search UID, email, username, coin"
          className="max-w-xs h-9"
        />
        <Button size="sm" variant="outline" onClick={() => void load()}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
        </Button>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
            <tr>
              {["User", "UID", "Type", "Coin", "Price", "Quantity", "Total USDT", "Fee", "Date"].map((h) => (
                <th key={h} className="text-left px-3 py-2 whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={9} className="text-center py-8 text-muted-foreground">{loading ? "Loading…" : "No spot trades yet"}</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-border/50">
                <td className="px-3 py-2 whitespace-nowrap">
                  <div className="font-medium">{r.profile?.username || r.profile?.full_name || "—"}</div>
                  <div className="text-xs text-muted-foreground">{r.profile?.email ?? "—"}</div>
                </td>
                <td className="px-3 py-2 font-mono text-xs">{r.profile?.uid ?? "—"}</td>
                <td className="px-3 py-2">
                  <Badge className={r.trade_type === "BUY" ? "bg-emerald-600 hover:bg-emerald-600" : "bg-red-600 hover:bg-red-600"}>{r.trade_type}</Badge>
                </td>
                <td className="px-3 py-2 whitespace-nowrap">{r.coin_symbol}</td>
                <td className="px-3 py-2 tabular-nums">{usd(r.price)}</td>
                <td className="px-3 py-2 tabular-nums">{Number(r.quantity).toLocaleString("en-US", { maximumFractionDigits: 8 })}</td>
                <td className="px-3 py-2 tabular-nums font-semibold">{usd(r.total_usdt)}</td>
                <td className="px-3 py-2 tabular-nums text-emerald-500">{usd(r.fee_amount)}</td>
                <td className="px-3 py-2 text-xs whitespace-nowrap">{new Date(r.created_at).toLocaleString("en-GB")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
};

export default AdminSpotTrades;
