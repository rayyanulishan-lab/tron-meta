import { useEffect, useState } from "react";
import { adminCall } from "@/lib/adminApi";
import { useCoinGecko } from "@/hooks/useCoinGecko";
import { fetchExternalQuotes, type ExternalQuote } from "@/lib/marketFeed";
import { getExternalAsset } from "@/lib/assets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Check, Loader2, Pencil, Trash2, X } from "lucide-react";

const money = (n: number) =>
  `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function usePriceOf() {
  const { getCoinById } = useCoinGecko();
  const [quotes, setQuotes] = useState<Record<string, ExternalQuote>>({});
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const q = await fetchExternalQuotes();
      if (alive && Object.keys(q).length) setQuotes(q);
    };
    void load();
    const id = window.setInterval(load, 30000);
    return () => { alive = false; window.clearInterval(id); };
  }, []);
  return (a: any): number => {
    const extSym = String(a.coin_id).startsWith("ext-")
      ? String(a.coin_id).slice(4).toUpperCase()
      : getExternalAsset(a.coin_symbol)?.symbol;
    if (extSym && getExternalAsset(extSym)) return quotes[extSym]?.price ?? 0;
    return getCoinById(a.coin_id)?.current_price ?? 0;
  };
}

function HoldingRow({ a, price, overwrite, onChanged }: { a: any; price: number; overwrite: boolean; onChanged: () => void }) {
  const qty = Number(a.quantity);
  const cost = Number(a.total_spent_usdt);
  const p = price > 0 ? price : qty > 0 ? cost / qty : 0;
  const value = qty * p;
  const pnl = value - cost;
  const pct = cost > 0 ? (pnl / cost) * 100 : 0;

  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dQty, setDQty] = useState("");
  const [dCost, setDCost] = useState("");
  const [dAvg, setDAvg] = useState("");
  const [dPnl, setDPnl] = useState("");
  const [dPct, setDPct] = useState("");

  const sync = (q: number, c: number) => {
    setDQty(String(q)); setDCost(c.toFixed(2));
    setDAvg(q > 0 ? String(+(c / q).toPrecision(10)) : "0");
    const v = q * p;
    setDPnl((v - c).toFixed(2));
    setDPct(c > 0 ? (((v - c) / c) * 100).toFixed(2) : "0");
  };
  const start = () => { sync(qty, cost); setEditing(true); };
  const n = (s: string) => Number(s);

  const save = async () => {
    const q = n(dQty), c = n(dCost);
    if (!Number.isFinite(q) || q < 0 || !Number.isFinite(c) || c < 0) { toast.error("Invalid numbers"); return; }
    setBusy(true);
    try {
      await adminCall("overwrite_record", { entity: "user_crypto_assets", id: a.id, patch: { quantity: q, total_spent_usdt: c } });
      toast.success("Holding updated — P&L now runs live from the new values");
      setEditing(false); onChanged();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try {
      await adminCall("delete_record", { entity: "user_crypto_assets", id: a.id });
      toast.success("Holding deleted"); onChanged();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="rounded-lg border p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{a.coin_symbol} · {qty.toLocaleString(undefined, { maximumFractionDigits: 8 })}</p>
          <p className="text-xs text-muted-foreground">
            Cost {money(cost)} · Value {money(value)} · Price {p ? p.toPrecision(6) : "—"}
          </p>
          <p className={`text-xs font-semibold ${pnl >= 0 ? "text-green-500" : "text-destructive"}`}>
            P&L {pnl >= 0 ? "+" : ""}{money(pnl)} ({pct >= 0 ? "+" : ""}{pct.toFixed(2)}%)
          </p>
        </div>
        {overwrite && !editing && (
          <div className="flex gap-1">
            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={start} title="Edit holding"><Pencil className="h-3.5 w-3.5" /></Button>
            <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" disabled={busy} onClick={remove} title="Delete holding">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            </Button>
          </div>
        )}
      </div>
      {editing && (
        <div className="mt-3 space-y-3 border-t pt-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1"><Label className="text-xs">Quantity</Label>
              <Input className="h-8" inputMode="decimal" value={dQty} onChange={(e) => { setDQty(e.target.value); const q = n(e.target.value); if (Number.isFinite(q)) sync(q, n(dCost)); setDQty(e.target.value); }} /></div>
            <div className="space-y-1"><Label className="text-xs">Cost basis (USD)</Label>
              <Input className="h-8" inputMode="decimal" value={dCost} onChange={(e) => { const c = n(e.target.value); if (Number.isFinite(c)) sync(n(dQty), c); setDCost(e.target.value); }} /></div>
            <div className="space-y-1"><Label className="text-xs">Avg buy price</Label>
              <Input className="h-8" inputMode="decimal" value={dAvg} onChange={(e) => { const v = n(e.target.value); if (Number.isFinite(v)) sync(n(dQty), n(dQty) * v); setDAvg(e.target.value); }} /></div>
            <div className="space-y-1"><Label className="text-xs">P&L right now (USD)</Label>
              <Input className="h-8" inputMode="decimal" value={dPnl} onChange={(e) => { const v = n(e.target.value); if (Number.isFinite(v)) sync(n(dQty), Math.max(0, n(dQty) * p - v)); setDPnl(e.target.value); }} /></div>
            <div className="space-y-1"><Label className="text-xs">P&L right now (%)</Label>
              <Input className="h-8" inputMode="decimal" value={dPct} onChange={(e) => { const v = n(e.target.value); if (Number.isFinite(v) && v > -100) sync(n(dQty), (n(dQty) * p) / (1 + v / 100)); setDPct(e.target.value); }} /></div>
          </div>
          <p className="text-xs text-muted-foreground">Setting P&L adjusts the cost basis. After saving, P&L keeps moving with the live price from the edited values.</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={save} disabled={busy}>{busy ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Check className="mr-1 h-3.5 w-3.5" />} Save</Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}><X className="mr-1 h-3.5 w-3.5" /> Cancel</Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminHoldings({ assets, overwrite, onChanged }: { assets: any[]; overwrite: boolean; onChanged: () => void }) {
  const priceOf = usePriceOf();
  if (!assets.length) return <p className="text-sm text-muted-foreground">No holdings.</p>;
  return (
    <div className="space-y-2">
      {assets.map((a) => <HoldingRow key={a.id} a={a} price={priceOf(a)} overwrite={overwrite} onChanged={onChanged} />)}
    </div>
  );
}
