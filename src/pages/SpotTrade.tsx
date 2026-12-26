import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Search, Loader2, ArrowUpRight, ArrowDownLeft, ChevronDown, WalletCards, CircleDollarSign, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCoinGecko } from "@/hooks/useCoinGecko";
import { COMMODITY_ASSETS, FOREX_ASSETS, STOCK_ASSETS, getExternalAsset, type AssetDef } from "@/lib/assets";
import AssetLogo from "@/components/market/AssetLogo";

import { fetchExternalQuotes, type ExternalQuote } from "@/lib/marketFeed";
import { useLivePrices } from "@/hooks/useLivePrices";
import { useCryptoPortfolio } from "@/hooks/useCryptoPortfolio";
import { toast } from "@/hooks/use-toast";
import BottomNavBar from "@/components/BottomNavBar";
import KycGate from "@/components/KycGate";
import LiveOrderBook from "@/components/market/LiveOrderBook";
import BotTradePanel from "@/components/bot-trade/BotTradePanel";
import BotTradeHistory from "@/components/bot-trade/BotTradeHistory";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";

const FEE_RATE = 0.0001;

const fmtUsd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: n < 1 ? 6 : 2 })}`;
const fmtQty = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 8 });


interface SpotTradeRow {
  id: string;
  trade_type: "BUY" | "SELL";
  coin_symbol: string;
  price: number;
  quantity: number;
  total_usdt: number;
  fee_amount: number;
  net_usdt: number;
  created_at: string;
}

interface SpotOrderRow {
  id: string;
  order_type: "BUY" | "SELL";
  coin_id: string;
  coin_symbol: string;
  coin_name: string;
  target_price: number;
  usdt_amount: number;
  coin_qty: number;
  status: string;
  created_at: string;
}

const SpotTradeTerminal = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { coins, loading: coinsLoading } = useCoinGecko();
  const { assets, refresh: refreshAssets } = useCryptoPortfolio();

  const [mode, setModeState] = useState<"spot" | "ai">(params.get("tab") === "ai" ? "ai" : "spot");
  const setMode = (m: "spot" | "ai") => {
    setModeState(m);
    const next = new URLSearchParams(params);
    if (m === "ai") next.set("tab", "ai"); else next.delete("tab");
    setParams(next, { replace: true });
  };
  const [side, setSide] = useState<"BUY" | "SELL">((params.get("side") as "BUY" | "SELL") || "BUY");
  const [selectedId, setSelectedId] = useState<string>(params.get("coin") ?? "bitcoin");
  const [search, setSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState("crypto");
  const [amount, setAmount] = useState("");
  const [balance, setBalance] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [history, setHistory] = useState<SpotTradeRow[]>([]);
  const [orderMode, setOrderMode] = useState<"MARKET" | "LIMIT">("MARKET");
  const [targetPrice, setTargetPrice] = useState("");
  const [openOrders, setOpenOrders] = useState<SpotOrderRow[]>([]);
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const fillingRef = useRef<Set<string>>(new Set());
  const [activityTab, setActivityTab] = useState<"possession" | "auto" | "orders" | "assets">("possession");


  const [quotes, setQuotes] = useState<Record<string, ExternalQuote>>({});

  // Real forex / stock / commodity prices for the non-crypto markets.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const next = await fetchExternalQuotes();
      if (!cancelled && Object.keys(next).length) setQuotes(next);
    };
    void load();
    const id = window.setInterval(load, 30000);
    return () => { cancelled = true; window.clearInterval(id); };
  }, []);

  /** Non-crypto markets are addressed as ext-<SYMBOL>. */
  const externalAsset = useMemo(
    () => (selectedId.startsWith("ext-") ? getExternalAsset(selectedId.slice(4)) : undefined),
    [selectedId],
  );

  // Forex, stocks and metals are spot-only: no AI trading on these markets.
  useEffect(() => {
    if (externalAsset) setModeState("spot");
  }, [externalAsset]);

  const coin = useMemo(() => {
    if (externalAsset) {
      const q = quotes[externalAsset.symbol];
      return {
        id: `ext-${externalAsset.symbol}`,
        symbol: externalAsset.symbol,
        name: externalAsset.name,
        image: "",
        current_price: q?.price ?? 0,
        price_change_percentage_24h: q?.change ?? 0,
      } as any;
    }
    return coins.find((c) => c.id === selectedId);
  }, [coins, selectedId, externalAsset, quotes]);
  const symbolUpper = (coin?.symbol ?? "").toUpperCase();
  const liveSymbols = useMemo(
    () => (symbolUpper && !externalAsset ? [symbolUpper] : []),
    [symbolUpper, externalAsset],
  );
  const { prices } = useLivePrices(liveSymbols);
  const live = prices[symbolUpper];
  const price = live?.price ?? coin?.current_price ?? 0;
  const change24h = live?.change24h ?? coin?.price_change_percentage_24h ?? 0;

  const holding = assets.find((a) => a.coin_id === selectedId);
  const holdingQty = holding?.quantity ?? 0;

  const loadAccount = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { navigate("/auth"); return; }
    const { data: p } = await supabase.from("profiles").select("balance").eq("user_id", user.id).single();
    setBalance(Number(p?.balance ?? 0));
    const { data: rows } = await (supabase as any)
      .from("spot_trades")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    setHistory((rows ?? []) as SpotTradeRow[]);
  }, [navigate]);

  const loadOrders = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await (supabase as any)
      .from("spot_orders")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "open")
      .order("created_at", { ascending: false });
    setOpenOrders((data ?? []) as SpotOrderRow[]);
  }, []);

  useEffect(() => { void loadAccount(); void loadOrders(); }, [loadAccount, loadOrders]);

  // Auto-execute open orders once the market reaches their target price
  useEffect(() => {
    if (openOrders.length === 0 || coins.length === 0) return;
    const run = async () => {
      for (const o of openOrders) {
        if (fillingRef.current.has(o.id)) continue;
        const market = coins.find((c) => c.id === o.coin_id)?.current_price ?? 0;
        if (market <= 0) continue;
        const hit = o.order_type === "BUY" ? market <= Number(o.target_price) : market >= Number(o.target_price);
        if (!hit) continue;
        fillingRef.current.add(o.id);
        try {
          const { data, error } = await (supabase as any).rpc("fill_spot_order", { p_order_id: o.id });
          if (!error && data?.success) {
            toast({
              title: "Auto order filled",
              description: `${o.order_type === "BUY" ? "Bought" : "Sold"} ${o.coin_symbol} at ${fmtUsd(Number(o.target_price))}`,
            });
            await Promise.all([loadAccount(), loadOrders(), refreshAssets()]);
          }
        } finally {
          fillingRef.current.delete(o.id);
        }
      }
    };
    void run();
  }, [coins, openOrders, loadAccount, loadOrders, refreshAssets]);


  useEffect(() => {
    const next = new URLSearchParams(params);
    next.set("coin", selectedId);
    next.set("side", side);
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, side]);

  const numericAmount = Number(amount) || 0;
  const fee = side === "BUY" ? numericAmount * FEE_RATE : numericAmount * price * FEE_RATE;
  const receiveCoin = price > 0 ? (numericAmount - fee) / price : 0;
  const receiveUsdt = numericAmount * price - fee;

  const setPercent = (pct: number) => {
    const base = side === "BUY" ? balance : holdingQty;
    const value = base * pct;
    if (side === "SELL" && pct >= 1) {
      setAmount(String(holdingQty));
      return;
    }
    setAmount(side === "BUY" ? value.toFixed(2) : String(Number(value.toFixed(8))));
  };

  const allocation = useMemo(() => {
    const available = side === "BUY" ? balance : holdingQty;
    return available > 0 ? Math.min(100, Math.max(0, (numericAmount / available) * 100)) : 0;
  }, [balance, holdingQty, numericAmount, side]);

  const allOrders = history;
  const possession = useMemo(
    () => assets.find((a) => a.coin_id === selectedId && a.quantity > 0) ?? null,
    [assets, selectedId]
  );

  const isSellMax = side === "SELL" && holdingQty > 0 && numericAmount >= holdingQty * (1 - 1e-6);
  const sellQty = isSellMax ? holdingQty : numericAmount;
  const numericTarget = Number(targetPrice) || 0;

  const cancelOrder = async (id: string) => {
    setCancelingId(id);
    try {
      const { data, error } = await (supabase as any).rpc("cancel_spot_order", { p_order_id: id });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error ?? "Could not cancel");
      toast({ title: "Order cancelled" });
      await Promise.all([loadAccount(), loadOrders(), refreshAssets()]);
    } catch (e: any) {
      toast({ title: "Cancel failed", description: e.message, variant: "destructive" });
    } finally {
      setCancelingId(null);
    }
  };

  const submit = async () => {
    if (!coin || price <= 0) { toast({ title: "Price unavailable", description: "Try again in a moment.", variant: "destructive" }); return; }
    if (numericAmount <= 0) { toast({ title: "Enter an amount", variant: "destructive" }); return; }
    if (side === "BUY" && numericAmount > balance) { toast({ title: "Insufficient balance", variant: "destructive" }); return; }
    if (side === "SELL" && numericAmount > holdingQty * (1 + 1e-6)) { toast({ title: "Insufficient coin balance", variant: "destructive" }); return; }
    if (orderMode === "LIMIT" && numericTarget <= 0) { toast({ title: "Enter a target price", variant: "destructive" }); return; }

    setSubmitting(true);
    try {
      if (orderMode === "LIMIT") {
        const { data, error } = await (supabase as any).rpc("place_spot_order", {
          p_coin_id: coin.id,
          p_coin_symbol: coin.symbol,
          p_coin_name: coin.name,
          p_order_type: side,
          p_target_price: numericTarget,
          p_amount: side === "BUY" ? numericAmount : sellQty,
        });
        if (error) throw error;
        if (!data?.success) throw new Error(data?.error ?? "Order failed");
        toast({
          title: "Auto order placed",
          description: `${side === "BUY" ? "Buy" : "Sell"} ${symbolUpper} when price reaches ${fmtUsd(numericTarget)}`,
        });
        setAmount("");
        setTargetPrice("");
        setActivityTab("auto");
        await Promise.all([loadAccount(), loadOrders(), refreshAssets()]);
        return;
      }

      const rpc = side === "BUY"
        ? (supabase as any).rpc("execute_spot_buy", {
            p_coin_id: coin.id,
            p_coin_symbol: coin.symbol,
            p_coin_name: coin.name,
            p_usdt_amount: numericAmount,
            p_coin_price: price,
          })
        : (supabase as any).rpc("execute_spot_sell", {
            p_coin_id: coin.id,
            p_coin_qty: sellQty,
            p_coin_price: price,
          });
      const { data, error } = await rpc;
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error ?? "Trade failed");

      toast({
        title: side === "BUY" ? "Purchase complete" : "Sale complete",
        description: side === "BUY"
          ? `You received ${fmtQty(Number(data.quantity))} ${symbolUpper}`
          : `You received ${fmtUsd(Number(data.net_usdt))}`,
      });
      setAmount("");
      await Promise.all([loadAccount(), refreshAssets()]);

    } catch (e: any) {
      toast({ title: "Trade failed", description: e.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const SPOT_TABS: Array<{ key: string; label: string; assets?: AssetDef[] }> = [
    { key: "crypto", label: "Crypto" },
    { key: "forex", label: "Forex", assets: FOREX_ASSETS },
    { key: "stocks", label: "Stocks", assets: STOCK_ASSETS },
    { key: "metals", label: "Metals & Oil", assets: COMMODITY_ASSETS },
  ];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const tab = SPOT_TABS.find((t) => t.key === pickerTab);
    if (tab?.assets) {
      const rows = tab.assets.map((a) => ({
        id: `ext-${a.symbol}`,
        symbol: a.symbol,
        name: `${a.name} (${a.pair})`,
        image: "",
        current_price: quotes[a.symbol]?.price ?? 0,
        price_change_percentage_24h: quotes[a.symbol]?.change ?? 0,
      })) as any[];
      if (!q) return rows;
      return rows.filter((c) => c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q));
    }
    if (!q) return coins.slice(0, 60);
    return coins.filter((c) => c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q)).slice(0, 60);
  }, [coins, search, pickerTab, quotes]);

  const isUp = change24h >= 0;
  const turnover = coin?.total_volume ?? 0;
  const high24h = coin?.high_24h ?? price;
  const low24h = coin?.low_24h ?? price;

  return (
    <div className="min-h-screen bg-background pb-24 font-trade text-foreground lg:pb-8">
      <header className="sticky top-0 z-30 border-b border-border/50 bg-background/95">
        <div className="mx-auto flex h-12 max-w-7xl items-center px-3 sm:px-6">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")} aria-label="Back to home" className="h-9 w-9 text-muted-foreground"><ArrowLeft className="h-5 w-5" /></Button>
          <div className="ml-2 font-trade-display text-lg font-semibold">Trade</div>
          <div className="ml-auto flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-success" />Live</div>
        </div>
        <div className="mx-auto max-w-7xl px-3 pb-2 sm:px-6">
          <div className={`grid gap-1 rounded-md border border-border/60 bg-muted/30 p-1 ${externalAsset ? "grid-cols-1" : "grid-cols-2"}`}>
            {(externalAsset
              ? ([["spot", "Spot Trade"]] as const)
              : ([["spot", "Spot Trade"], ["ai", "AI Trade"]] as const)
            ).map(([value, label]) => (
              <Button
                key={value}
                variant="ghost"
                onClick={() => setMode(value)}
                className={`h-8 rounded-sm text-[12px] font-semibold transition-colors ${mode === value ? "bg-primary/15 text-primary hover:bg-primary/20" : "text-muted-foreground hover:bg-transparent hover:text-foreground"}`}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
      </header>

      {mode === "ai" && !externalAsset ? (
        <main className="mx-auto max-w-lg px-0">
          <Tabs defaultValue="trade" className="w-full">
            <TabsList className="h-10 w-full rounded-none border-b border-border/60 bg-card/40">
              <TabsTrigger value="trade" className="flex-1 rounded-none text-xs data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:bg-transparent">Trade</TabsTrigger>
              <TabsTrigger value="history" className="flex-1 rounded-none text-xs data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:bg-transparent">My Trades</TabsTrigger>
            </TabsList>
            <TabsContent value="trade" className="mt-0">
              <KycGate feature="AI Trade">
                <BotTradePanel userBalance={balance} onTradeComplete={loadAccount} />
              </KycGate>
            </TabsContent>
            <TabsContent value="history" className="mt-0">
              <BotTradeHistory onTradeUpdate={loadAccount} />
            </TabsContent>
          </Tabs>
        </main>
      ) : (
      <KycGate feature="spot trading">

        <main className="mx-auto max-w-7xl lg:px-6 lg:py-5">
          <section className="border-b border-border/50 px-4 py-3 lg:border lg:bg-card/30">
            <div className="flex items-start justify-between gap-4">
              <Button variant="ghost" onClick={() => setPickerOpen(true)} className="h-auto min-w-0 justify-start px-0 hover:bg-transparent">
                <div className="min-w-0 text-left"><div className="flex items-center gap-1 font-trade-display text-xl font-semibold">{symbolUpper}/USDT <ChevronDown className="h-4 w-4" /></div><div className="text-xs text-muted-foreground">{coin?.name ?? "Select coin"}</div></div>
              </Button>
              <div className="rounded-sm border border-tradeBuy/30 bg-tradeBuy/5 px-2 py-1 text-[10px] font-semibold tracking-wide text-tradeBuy">SPOT MARKET</div>
            </div>
            <div className="mt-3 grid grid-cols-[1fr_auto] gap-5">
              <div><div className={`font-trade-display text-[28px] font-medium leading-none tabular-nums ${isUp ? "text-tradeBuy" : "text-tradeSell"}`}>{price > 0 ? fmtUsd(price).slice(1) : "—"}</div><div className={`mt-1 text-xs ${isUp ? "text-tradeBuy" : "text-tradeSell"}`}>≈ {fmtUsd(price)} &nbsp; {isUp ? "+" : ""}{change24h.toFixed(2)}%</div></div>
              <div className="grid grid-cols-[auto_auto] gap-x-4 text-[10px]"><span className="text-muted-foreground">24h High</span><span className="text-right tabular-nums">{fmtUsd(high24h)}</span><span className="text-muted-foreground">24h Low</span><span className="text-right tabular-nums">{fmtUsd(low24h)}</span><span className="text-muted-foreground">24h Volume</span><span className="text-right tabular-nums">${(turnover / 1_000_000).toFixed(2)}M</span></div>
            </div>
          </section>

          <div className="lg:border-x lg:border-border/50">
            <section>
              <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(135px,0.85fr)] gap-3 px-4 py-4 lg:mx-auto lg:max-w-3xl lg:gap-8 lg:px-6 lg:py-6">
                <div className="min-w-0 space-y-3">
                   <div className="grid grid-cols-2 border-b border-border/70">
                     <Button variant="ghost" onClick={() => { setSide("BUY"); setAmount(""); }} className={`h-10 rounded-none border-b-2 text-xs font-semibold ${side === "BUY" ? "border-tradeBuy text-tradeBuy hover:bg-tradeBuy/5" : "border-transparent text-muted-foreground"}`}>Buy</Button>
                     <Button variant="ghost" onClick={() => { setSide("SELL"); setAmount(""); }} className={`h-10 rounded-none border-b-2 text-xs font-semibold ${side === "SELL" ? "border-tradeSell text-tradeSell hover:bg-tradeSell/5" : "border-transparent text-muted-foreground"}`}>Sell</Button>
                  </div>
                  <div className="grid grid-cols-2 gap-1 rounded-sm bg-muted/40 p-1">
                    {(["MARKET", "LIMIT"] as const).map((m) => (
                      <Button key={m} variant="ghost" onClick={() => { setOrderMode(m); if (m === "LIMIT" && !targetPrice && price > 0) setTargetPrice(String(Number(price.toFixed(price < 1 ? 6 : 2)))); }} className={`h-8 rounded-sm text-[11px] font-semibold ${orderMode === m ? "border border-border/70 bg-background text-foreground hover:bg-background" : "text-muted-foreground hover:bg-transparent"}`}>{m === "MARKET" ? "Market" : "Auto order"}</Button>
                    ))}
                  </div>
                  {orderMode === "LIMIT" && (
                    <div className="relative">
                      <Input inputMode="decimal" value={targetPrice} onChange={(e) => setTargetPrice(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="Target price" className="h-11 rounded-sm border-transparent bg-muted/60 pr-14 font-mono text-sm tabular-nums focus-visible:ring-1" />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-muted-foreground">USDT</span>
                    </div>
                  )}

                  <div className="relative"><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0" className="h-12 rounded-sm border-transparent bg-muted/60 pr-14 font-mono text-lg tabular-nums focus-visible:ring-1" /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold">{side === "BUY" ? "USDT" : symbolUpper}</span></div>
                   <div className="pt-1">
                     <Slider value={[allocation]} min={0} max={100} step={1} onValueChange={([value]) => setPercent(value / 100)} aria-label="Order amount percentage" className="[&_[role=slider]]:h-4 [&_[role=slider]]:w-4 [&_[role=slider]]:border-tradeBuy [&_[role=slider]]:bg-background [&_[data-orientation=horizontal]>span]:bg-tradeBuy" />
                     <div className="mt-2 flex justify-between text-[9px] tabular-nums text-muted-foreground"><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div>
                  </div>
                  <div className="space-y-1.5 text-[10px]"><div className="flex justify-between"><span className="text-muted-foreground">{side === "BUY" ? "Available" : "You hold"}</span><span className="tabular-nums">{side === "BUY" ? `${balance.toFixed(2)} USDT` : `${fmtQty(holdingQty)} ${symbolUpper}`}</span></div><div className="flex justify-between"><span className="text-muted-foreground">Est. receive</span><span className="tabular-nums">{side === "BUY" ? `${fmtQty(Math.max(receiveCoin, 0))} ${symbolUpper}` : fmtUsd(Math.max(receiveUsdt, 0))}</span></div></div>
                   <Button onClick={submit} disabled={submitting || coinsLoading || numericAmount <= 0} className={`h-11 w-full rounded-sm font-semibold transition-transform duration-150 active:scale-[0.99] motion-reduce:transition-none ${side === "BUY" ? "bg-tradeBuy text-tradeBuy-foreground hover:bg-tradeBuy/90" : "bg-tradeSell text-tradeSell-foreground hover:bg-tradeSell/90"}`}>{submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : orderMode === "LIMIT" ? `Place auto ${side === "BUY" ? "buy" : "sell"}` : `${side === "BUY" ? "Buy" : "Sell"} ${symbolUpper}`}</Button>
                </div>
                <LiveOrderBook price={price} change24h={change24h} symbol={symbolUpper} />
              </div>
            </section>
          </div>

          <section className="border-t border-border/60">
            <div className="flex border-b border-border/60 px-2">
              {([["possession", "Possession"], ["auto", "Auto orders"], ["orders", "Orders"], ["assets", "Assets"]] as const).map(([tab, label]) => <Button key={tab} variant="ghost" onClick={() => setActivityTab(tab)} className={`h-11 flex-1 rounded-none border-b-2 px-1 text-[11px] font-semibold ${activityTab === tab ? "border-primary text-foreground" : "border-transparent text-muted-foreground"}`}>{label}{tab === "auto" && openOrders.length > 0 ? ` (${openOrders.length})` : ""}</Button>)}
            </div>
            <div className="p-4 lg:mx-auto lg:max-w-3xl">
              {activityTab === "possession" && (!possession ? <div className="py-7 text-center text-xs text-muted-foreground">You do not possess any {symbolUpper} yet</div> : (
                <div className="border-b border-border/40 pb-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <AssetLogo symbol={possession.coin_symbol} image={possession.image ?? undefined} size={24} />
                      <span className="text-sm font-medium">{possession.coin_symbol}/USDT</span>
                    </div>
                    <div className={`text-sm tabular-nums ${possession.pnl >= 0 ? "text-tradeBuy" : "text-tradeSell"}`}>{possession.pnl >= 0 ? "+" : "-"}{fmtUsd(Math.abs(possession.pnl))} ({possession.pnl >= 0 ? "+" : ""}{possession.pnlPercent.toFixed(2)}%)</div>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
                    <div className="flex justify-between"><span className="text-muted-foreground">You possess</span><span className="tabular-nums">{fmtQty(possession.quantity)}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Avg buy</span><span className="tabular-nums">{fmtUsd(possession.avgPrice)}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Invested</span><span className="tabular-nums">{fmtUsd(possession.total_spent_usdt)}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Value now</span><span className="tabular-nums">{fmtUsd(possession.value)}</span></div>
                  </div>
                </div>
              ))}
              {activityTab === "auto" && (openOrders.length === 0 ? <div className="py-7 text-center text-xs text-muted-foreground">No auto orders waiting</div> : <div className="space-y-3">{openOrders.map((o) => (
                <div key={o.id} className="flex items-center gap-3 border-b border-border/40 pb-3">
                  <div className={`flex h-8 w-8 items-center justify-center rounded-sm ${o.order_type === "BUY" ? "bg-tradeBuy/10 text-tradeBuy" : "bg-tradeSell/10 text-tradeSell"}`}>
                    {o.order_type === "BUY" ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{o.order_type} {o.coin_symbol} @ {fmtUsd(Number(o.target_price))}</div>
                    <div className="text-[11px] text-muted-foreground">{o.order_type === "BUY" ? `${Number(o.usdt_amount).toFixed(2)} USDT held` : `${fmtQty(Number(o.coin_qty))} ${o.coin_symbol} held`} · waiting</div>
                  </div>
                  <Button variant="ghost" size="sm" disabled={cancelingId === o.id} onClick={() => cancelOrder(o.id)} className="h-8 rounded-sm px-2 text-[11px] text-muted-foreground hover:text-tradeSell">{cancelingId === o.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><X className="mr-1 h-3.5 w-3.5" />Cancel</>}</Button>
                </div>
              ))}</div>)}
              {activityTab === "orders" && (allOrders.length === 0 ? <div className="py-7 text-center text-xs text-muted-foreground">No orders yet</div> : <div className="space-y-3">{allOrders.slice(0, 20).map((h) => (
                  <div key={h.id} className="flex items-center gap-3">
                    <div className={`flex h-8 w-8 items-center justify-center rounded-sm ${h.trade_type === "BUY" ? "bg-tradeBuy/10 text-tradeBuy" : "bg-tradeSell/10 text-tradeSell"}`}>
                      {h.trade_type === "BUY" ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium">{h.trade_type} {h.coin_symbol}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {fmtQty(Number(h.quantity))} @ {fmtUsd(Number(h.price))}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm tabular-nums">{fmtUsd(Number(h.total_usdt))}</div>
                      <div className="text-[10px] text-muted-foreground">{new Date(h.created_at).toLocaleDateString("en-GB")}</div>
                    </div>
                  </div>
                ))}</div>)}

              {activityTab === "assets" && <div className="space-y-1">
                <div className="flex items-center gap-3 border-b border-border/40 p-2.5"><div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted"><CircleDollarSign className="h-4 w-4 text-muted-foreground" /></div><div className="flex-1"><div className="text-sm font-medium">USDT</div><div className="text-[11px] text-muted-foreground">Tether</div></div><div className="text-right"><div className="text-sm tabular-nums">{balance.toFixed(2)}</div><div className="text-[11px] text-muted-foreground">{fmtUsd(balance)}</div></div></div>
                {assets.map((a) => <Button key={a.id} variant="ghost" onClick={() => { setSelectedId(a.coin_id); setSide("SELL"); setAmount(""); }} className="h-auto w-full justify-start rounded-sm p-2.5 text-left hover:bg-muted/40"><AssetLogo symbol={a.coin_symbol} image={a.image ?? undefined} size={32} className="mr-3" /><div className="min-w-0 flex-1"><div className="text-sm font-medium">{a.coin_symbol}</div><div className="text-[11px] font-normal text-muted-foreground">{fmtQty(a.quantity)} · avg {fmtUsd(a.avgPrice)}</div></div><div className="text-right"><div className="text-sm tabular-nums">{fmtUsd(a.value)}</div><div className={`text-[11px] tabular-nums ${a.pnl >= 0 ? "text-tradeBuy" : "text-tradeSell"}`}>{a.pnl >= 0 ? "+" : ""}{a.pnlPercent.toFixed(2)}%</div></div></Button>)}
              </div>}
            </div>
          </section>
        </main>
      </KycGate>
      )}


      {/* coin picker */}
      {pickerOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm" onClick={() => setPickerOpen(false)} />
          <div className="sheet-drop fixed inset-x-0 top-0 z-50 mx-auto flex max-h-[88dvh] max-w-lg flex-col overflow-hidden rounded-b-2xl border border-border bg-card shadow-2xl pt-[env(safe-area-inset-top)]">
            <div className="flex justify-center pb-2 pt-3"><div className="h-1 w-10 rounded-full bg-muted" /></div>
            <div className="px-4 pb-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search crypto, forex, stocks, gold"
                  className="border-border bg-background pl-9"
                />
              </div>
              <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto">
                {SPOT_TABS.map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setPickerTab(t.key)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                      pickerTab === t.key ? "bg-primary text-primary-foreground" : "bg-muted/60 text-muted-foreground"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-y-auto px-2 pb-6">
              {filtered.map((c) => (
                <button
                  key={c.id}
                  onClick={() => { setSelectedId(c.id); setAmount(""); setPickerOpen(false); setSearch(""); }}
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors hover:bg-muted/60"
                >
                  <AssetLogo symbol={String(c.symbol)} image={c.image} size={32} />

                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{c.name}</div>
                    <div className="text-[11px] text-muted-foreground">{c.symbol.toUpperCase()}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm tabular-nums">{fmtUsd(c.current_price)}</div>
                    <div className={`text-[11px] tabular-nums ${c.price_change_percentage_24h >= 0 ? "text-success" : "text-destructive"}`}>
                      {c.price_change_percentage_24h?.toFixed(2)}%
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <BottomNavBar />
    </div>
  );
};

export default SpotTradeTerminal;
