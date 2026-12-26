import { fmtCompact } from "@/lib/utils";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft, ChevronDown, Loader2, Minus, Plus, RefreshCw, Search, ShieldCheck,
  Trophy, TrendingDown, TrendingUp, Timer, Wallet, X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCoinGecko } from "@/hooks/useCoinGecko";
import { useKycStatus } from "@/hooks/useKycStatus";
import { toast } from "@/hooks/use-toast";
import BottomNavBar from "@/components/BottomNavBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import BinaryLiveChart from "@/components/binary/BinaryLiveChart";
import BinaryLeaderboard from "@/components/binary/BinaryLeaderboard";
import {
  fetchAnchors,
  fetchDeepAnchors,
  mergeAnchors,
  otcPrice,
  setShapeEvents,
  TICK_MS,
  type AnchorPoint,
  type ShapeEvent,
} from "@/lib/otcEngine";
import { computePayoutRate, marketMoodLabel } from "@/lib/binaryPayout";
import { nowMs, syncServerClock } from "@/lib/serverClock";
import { useTradeZone } from "@/hooks/useTradeZone";
import {
  clockExpiryLadder,
  formatDurationLabel,
  formatZoneTime,
  PURCHASE_LOCK_SEC,
} from "@/lib/tradeClock";
import {
  FOREX_ASSETS,
  getExternalAsset,
  type AssetCategory,
} from "@/lib/assets";
import AssetLogo from "@/components/market/AssetLogo";
import { fetchExternalAnchors, fetchExternalQuotes } from "@/lib/marketFeed";


import {
  playPlaceSound, playWinSound,
  playLossSound, playTieSound, playTopupSound,
} from "@/lib/binarySound";

const DURATIONS = [
  { seconds: 5, label: "5s" },
  { seconds: 15, label: "15s" },
  { seconds: 30, label: "30s" },
  { seconds: 60, label: "1m" },
  { seconds: 120, label: "2m" },
  { seconds: 180, label: "3m" },
  { seconds: 300, label: "5m" },
  { seconds: 600, label: "10m" },
  { seconds: 900, label: "15m" },
  { seconds: 1800, label: "30m" },
  { seconds: 3600, label: "1h" },
  { seconds: 7200, label: "2h" },
  { seconds: 10800, label: "3h" },
  { seconds: 14400, label: "4h" },
  { seconds: 18000, label: "5h" },
];


const QUICK_AMOUNTS = [1, 5, 10, 25, 50, 100];

// Every OTC pair runs on the hyper-volatile engine
const BINARY_SYMBOLS = [
  "BTC", "ETH", "BNB", "XRP", "SOL", "DOGE", "ADA", "TRX", "LTC", "LINK", "AVAX", "DOT",
  "BCH", "XLM", "ETC", "ATOM", "HBAR", "ALGO", "VET", "NEO", "DASH", "ZEC", "XTZ", "EGLD",
  "PEPE", "SHIB", "FLOKI", "BONK", "WIF", "ORDI", "PENGU", "TRUMP", "JASMY",
  "SUI", "NEAR", "APT", "INJ", "TIA", "SEI", "ARB", "OP", "STRK", "ICP", "FIL", "STX",
  "RENDER", "IMX", "MANA", "SAND", "AXS", "GALA", "FLOW", "CHZ", "ENS", "DYDX",
  "AAVE", "UNI", "CAKE", "CRV", "LDO", "GRT", "FET", "THETA", "RUNE", "KAVA", "QNT",
  "1INCH", "JUP", "PYTH", "WLD", "ENA", "ONDO", "VIRTUAL", "TAO",
];

// Binary keeps only the OTC markets: crypto plus the high-volatility forex pairs.
// Stocks and commodities stay real-market-only and live on the market pages.
const CATEGORY_TABS: Array<{ key: AssetCategory; label: string }> = [
  { key: "crypto", label: "Crypto" },
  { key: "forex", label: "Forex OTC" },
];

// Real-market-only forex pairs that are not offered as OTC in Binary.
const BINARY_EXCLUDED = new Set(["IRRUSD"]);
const BINARY_EXTERNAL_ASSETS = FOREX_ASSETS.filter((a) => !BINARY_EXCLUDED.has(a.symbol));

const CATEGORY_SYMBOLS: Record<AssetCategory, string[]> = {
  crypto: BINARY_SYMBOLS,
  forex: BINARY_EXTERNAL_ASSETS.map((a) => a.symbol),
  stocks: [],
  commodities: [],
};


/** OTC label shown next to a pair, e.g. BTC/USDT or EUR/USD. */
const pairLabel = (sym: string) => getExternalAsset(sym)?.pair ?? `${sym.toUpperCase()}/USDT`;

// Friendly names for pairs the market feed may not return.
const COIN_NAMES: Record<string, string> = {
  BTC: "Bitcoin", ETH: "Ethereum", BNB: "BNB", XRP: "XRP", SOL: "Solana", DOGE: "Dogecoin",
  ADA: "Cardano", TRX: "TRON", LTC: "Litecoin", LINK: "Chainlink", AVAX: "Avalanche",
  DOT: "Polkadot", BCH: "Bitcoin Cash", XLM: "Stellar", ETC: "Ethereum Classic", ATOM: "Cosmos",
  HBAR: "Hedera", ALGO: "Algorand", VET: "VeChain", NEO: "Neo", DASH: "Dash", ZEC: "Zcash",
  XTZ: "Tezos", EGLD: "MultiversX", PEPE: "Pepe", SHIB: "Shiba Inu", FLOKI: "Floki",
  BONK: "Bonk", WIF: "dogwifhat", ORDI: "Ordinals", PENGU: "Pudgy Penguins", TRUMP: "Official Trump",
  JASMY: "JasmyCoin", SUI: "Sui", NEAR: "NEAR Protocol", APT: "Aptos", INJ: "Injective",
  TIA: "Celestia", SEI: "Sei", ARB: "Arbitrum", OP: "Optimism", STRK: "Starknet",
  ICP: "Internet Computer", FIL: "Filecoin", STX: "Stacks", RENDER: "Render", IMX: "Immutable",
  MANA: "Decentraland", SAND: "The Sandbox", AXS: "Axie Infinity", GALA: "Gala", FLOW: "Flow",
  CHZ: "Chiliz", ENS: "Ethereum Name Service", DYDX: "dYdX", AAVE: "Aave", UNI: "Uniswap",
  CAKE: "PancakeSwap", CRV: "Curve DAO", LDO: "Lido DAO", GRT: "The Graph", FET: "Artificial Superintelligence",
  THETA: "Theta Network", RUNE: "THORChain", KAVA: "Kava", QNT: "Quant", "1INCH": "1inch",
  JUP: "Jupiter", PYTH: "Pyth Network", WLD: "Worldcoin", ENA: "Ethena", ONDO: "Ondo",
  VIRTUAL: "Virtuals Protocol", TAO: "Bittensor",
};

interface BinaryTradeRow {
  id: string;
  coin_symbol: string;
  coin_name: string;
  direction: "HIGHER" | "LOWER";
  amount: number;
  duration_seconds: number;
  payout_rate: number;
  entry_price: number;
  exit_price: number | null;
  status: "pending" | "win" | "loss" | "tie";
  payout_amount: number;
  expire_at: string;
  created_at: string;
  is_demo?: boolean;
  close_bias?: number | null;
}

// Decimal precision follows the asset: forex shows pips (5 decimals), stocks
// and metals 2-3, and micro-cap coins keep their long tail so they never
// render as 0.00.
const priceDigits = (n: number, sym?: string) => {
  const asset = sym ? getExternalAsset(sym) : undefined;
  if (asset) return asset.digits;
  const a = Math.abs(n);
  if (a >= 1000) return 2;
  if (a >= 1) return 4;
  if (a >= 0.01) return 6;
  if (a >= 0.0001) return 8;
  return 10;
};

const fmtPrice = (n: number, sym?: string) => {
  const d = priceDigits(n, sym);
  return n.toLocaleString("en-US", { minimumFractionDigits: Math.min(d, 2), maximumFractionDigits: d });
};

const BinaryTrade = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { coins } = useCoinGecko();
  const { status: kycStatus, loading: kycLoading } = useKycStatus();

  const [symbol, setSymbol] = useState(() => {
    const requested = (params.get("coin") ?? "BTC").toUpperCase();
    const asset = getExternalAsset(requested);
    // Only crypto and forex are tradable here; anything else opens on BTC.
    if (asset && asset.category !== "forex") return "BTC";
    return requested;
  });

  const [duration, setDuration] = useState(60);
  const [expiryMode, setExpiryMode] = useState<"duration" | "time">(
    () => (localStorage.getItem("binary_expiry_mode") === "time" ? "time" : "duration"),
  );
  const [expiryAt, setExpiryAt] = useState<number | null>(null);
  const { zone } = useTradeZone();
  const [amount, setAmount] = useState("10");
  const [balance, setBalance] = useState(0);
  const [demoBalance, setDemoBalance] = useState(0);
  const [mode, setMode] = useState<"live" | "demo">(
    () => (localStorage.getItem("binary_account_mode") === "demo" ? "demo" : "live"),
  );
  const [serverRate, setServerRate] = useState<number | null>(null);
  const [placing, setPlacing] = useState<"HIGHER" | "LOWER" | null>(null);
  const [trades, setTrades] = useState<BinaryTradeRow[]>([]);
  const [ghosts, setGhosts] = useState<BinaryTradeRow[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const [kycOpen, setKycOpen] = useState(false);
  const [result, setResult] = useState<
    { status: "win" | "loss" | "tie"; value: number; demo: boolean; key: number } | null
  >(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<AssetCategory>(
    () => (getExternalAsset((params.get("coin") ?? "BTC").toUpperCase())?.category === "forex" ? "forex" : "crypto"),
  );

  const [now, setNow] = useState(() => nowMs());
  const [anchors, setAnchors] = useState<AnchorPoint[]>([]);
  const [price, setPrice] = useState(0);
  const [tickers, setTickers] = useState<Record<string, { price: number; change: number }>>({});
  const settlingRef = useRef(false);
  const priceRef = useRef(0);

  // Live spot prices + 24h change for every OTC pair, straight from the market.
  useEffect(() => {
    let cancelled = false;
    const wanted = new Set(BINARY_SYMBOLS.map((s) => `${s}USDT`));
    const hosts = ["https://api.binance.com", "https://data-api.binance.vision"];
    const load = async () => {
      for (const host of hosts) {
        try {
          const res = await fetch(`${host}/api/v3/ticker/24hr`);
          if (!res.ok) continue;
          const rows = (await res.json()) as Array<{ symbol: string; lastPrice: string; priceChangePercent: string }>;
          const next: Record<string, { price: number; change: number }> = {};
          rows.forEach((r) => {
            if (!wanted.has(r.symbol)) return;
            next[r.symbol.replace(/USDT$/, "")] = {
              price: parseFloat(r.lastPrice),
              change: parseFloat(r.priceChangePercent),
            };
          });
          if (!cancelled && Object.keys(next).length) setTickers(next);
          return;
        } catch { /* try next host */ }
      }
    };
    // Forex, stocks and commodities come from the central market feed so every
    // device reads the identical real price.
    const loadExternal = async () => {
      const quotes = await fetchExternalQuotes(true);
      if (cancelled || !Object.keys(quotes).length) return;
      setTickers((prev) => {
        const next = { ...prev };
        for (const [sym, q] of Object.entries(quotes)) {
          next[sym] = { price: q.price, change: q.change };
        }
        return next;
      });
    };
    void load();
    void loadExternal();
    const id = window.setInterval(load, 20000);
    const idExt = window.setInterval(loadExternal, 30000);
    return () => { cancelled = true; window.clearInterval(id); window.clearInterval(idExt); };
  }, []);

  const isDemo = mode === "demo";
  const activeBalance = isDemo ? demoBalance : balance;

  const marketCoin = useMemo(
    () => coins.find((c) => c.symbol.toUpperCase() === symbol),
    [coins, symbol],
  );
  const btcCoin = useMemo(() => coins.find((c) => c.symbol.toUpperCase() === "BTC"), [coins]);

  // Live payout rate follows the market: bullish tape pays more, bearish pays less.
  const localRate = useMemo(
    () =>
      computePayoutRate(
        Number(tickers[symbol]?.change ?? (marketCoin as any)?.price_change_percentage_24h ?? 0),
        Number(tickers.BTC?.change ?? (btcCoin as any)?.price_change_percentage_24h ?? 0),
      ),
    [marketCoin, btcCoin, tickers, symbol],
  );
  const payoutRate = serverRate ?? localRate;
  const mood = marketMoodLabel(payoutRate);

  // Confirm the rate with the server whenever the pair changes
  useEffect(() => {
    let cancelled = false;
    setServerRate(null);
    const fetchQuote = async () => {
      try {
        const sentAt = Date.now();
        const { data } = await supabase.functions.invoke("binary-trade", {
          body: { action: "quote", coin_symbol: symbol },
        });
        // Keep every device counting down on the same clock as the server.
        syncServerClock((data as any)?.server_now, Date.now() - sentAt);
        const rate = Number((data as any)?.payout_rate);
        if (!cancelled && Number.isFinite(rate) && rate > 0) setServerRate(rate);
      } catch {
        /* fall back to local rate */
      }
    };
    void fetchQuote();
    const id = window.setInterval(() => void fetchQuote(), 60000);
    return () => { cancelled = true; window.clearInterval(id); };
  }, [symbol]);

  // Real-market anchor series for the OTC engine.
  // Deep history (months of 4h/1h closes) loads once per pair, the 1m tape keeps
  // refreshing on top of it so long timeframes show real trends, not a flat comb.
  useEffect(() => {
    let cancelled = false;
    setAnchors([]);
    let deep: AnchorPoint[] = [];
    const external = Boolean(getExternalAsset(symbol));
    const refresh = async () => {
      // Forex / stocks / commodities track the real market through the shared
      // market feed, crypto through the public spot tape.
      const fine = external
        ? await fetchExternalAnchors(symbol)
        : await fetchAnchors(symbol, 1000, "1m");
      if (cancelled || (!fine.length && !deep.length)) return;
      setAnchors(mergeAnchors(deep, fine));
    };
    void (async () => {
      deep = external ? await fetchExternalAnchors(symbol) : await fetchDeepAnchors(symbol);
      if (!cancelled && deep.length) setAnchors(deep);
      await refresh();
    })();
    const id = window.setInterval(refresh, 30000);
    return () => { cancelled = true; window.clearInterval(id); };
  }, [symbol]);

  // Central expiry shaping events — the same rows for every device, so the
  // candle everybody sees closes on exactly the same side and price.
  useEffect(() => {
    let cancelled = false;
    setShapeEvents([]);
    const load = async () => {
      const { data } = await (supabase as any)
        .from("market_shaping")
        .select("coin_symbol, expire_ms, strike, side, window_ms, seed")
        .eq("coin_symbol", symbol)
        .gte("expire_ms", Date.now() - 120000);
      if (cancelled) return;
      const events: ShapeEvent[] = (data ?? []).map((r: any) => ({
        symbol: String(r.coin_symbol).toUpperCase(),
        expireMs: Number(r.expire_ms),
        strike: Number(r.strike),
        side: Number(r.side),
        windowMs: Number(r.window_ms),
        seed: String(r.seed),
      }));
      setShapeEvents(events);
    };
    void load();
    const id = window.setInterval(load, 2000);
    return () => { cancelled = true; window.clearInterval(id); setShapeEvents([]); };
  }, [symbol]);



  // OTC tick
  useEffect(() => {
    if (!anchors.length) return;
    const tick = () => {
      const t = nowMs();
      setNow(t);
      const p = otcPrice(symbol, t, anchors);
      priceRef.current = p;
      setPrice(p);
    };
    tick();
    const id = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(id);
  }, [symbol, anchors]);

  const prevPriceRef = useRef(0);
  const rising = price >= prevPriceRef.current;
  useEffect(() => { prevPriceRef.current = price; }, [price]);

  // Always show every OTC pair, even when the market feed is missing one.
  const availableCoins = useMemo(() => {
    const bySymbol = new Map<string, any>();
    coins.forEach((c) => bySymbol.set(c.symbol.toUpperCase(), c));
    const q = search.trim().toLowerCase();
    // While searching, look across crypto + forex OTC (the only binary markets).
    const source = q
      ? [...BINARY_SYMBOLS, ...BINARY_EXTERNAL_ASSETS.map((a) => a.symbol)]
      : CATEGORY_SYMBOLS[category];

    const list = source.map((sym) => {
      const asset = getExternalAsset(sym);
      const hit = asset ? undefined : bySymbol.get(sym);
      const live = tickers[sym];
      return {
        id: hit?.id ?? `otc-${sym}`,
        symbol: sym,
        name: asset?.name ?? hit?.name ?? COIN_NAMES[sym] ?? sym,
        image: hit?.image ?? "",
        current_price: live?.price ?? Number(hit?.current_price ?? 0),
        price_change_percentage_24h:
          live?.change ?? Number(hit?.price_change_percentage_24h ?? 0),
      } as any;
    });
    if (!q) return list;
    return list.filter(
      (c) =>
        String(c.name).toLowerCase().includes(q) ||
        String(c.symbol).toLowerCase().includes(q) ||
        pairLabel(String(c.symbol)).toLowerCase().includes(q),
    );
  }, [coins, search, tickers, category]);

  const loadAccount = useCallback(async () => {
    const { data: { user }, error: userErr } = await supabase.auth.getUser();
    if (!user) {
      // Clear a stale stored login so the next sign-in starts fresh.
      if (userErr) await supabase.auth.signOut({ scope: "local" });
      navigate("/auth");
      return;
    }
    const [{ data: profile }, { data: rows }, { data: demo }] = await Promise.all([
      supabase.from("profiles").select("balance").eq("user_id", user.id).maybeSingle(),
      (supabase as any)
        .from("binary_trades")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(40),
      (supabase as any).rpc("binary_demo_topup", { p_reset: false }),
    ]);
    setBalance(Number(profile?.balance ?? 0));
    setTrades((rows ?? []) as BinaryTradeRow[]);
    const demoBal = Number((demo as any)?.balance);
    if (Number.isFinite(demoBal)) setDemoBalance(demoBal);
  }, [navigate]);

  useEffect(() => { void loadAccount(); }, [loadAccount]);

  // Cross-device live sync: trades placed/settled on any device signed in to
  // this account appear here instantly, along with the updated balance.
  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    let timer: number | undefined;
    const refresh = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { void loadAccount(); }, 150);
    };
    void supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user || cancelled) return;
      channel = supabase
        .channel(`binary-sync-${user.id}`)
        .on("postgres_changes",
          { event: "*", schema: "public", table: "binary_trades", filter: `user_id=eq.${user.id}` },
          refresh)
        .on("postgres_changes",
          { event: "UPDATE", schema: "public", table: "profiles", filter: `user_id=eq.${user.id}` },
          refresh)
        .subscribe();
    });
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      if (channel) supabase.removeChannel(channel);
    };
  }, [loadAccount]);

  useEffect(() => {
    const next = new URLSearchParams(params);
    next.set("coin", symbol);
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol]);

  useEffect(() => { localStorage.setItem("binary_account_mode", mode); }, [mode]);

  const modeTrades = useMemo(
    () => trades.filter((t) => Boolean(t.is_demo) === isDemo),
    [trades, isDemo],
  );
  const activeTrades = useMemo(
    () => [...modeTrades.filter((t) => t.status === "pending"), ...ghosts],
    [modeTrades, ghosts],
  );
  const settledTrades = useMemo(() => modeTrades.filter((t) => t.status !== "pending"), [modeTrades]);

  // The chart is a pure function of time + spot anchors, so no open position is
  // registered anywhere: every device shows exactly the same market.

  // Settle expired trades on the server as soon as their countdown hits zero
  useEffect(() => {
    const expired = activeTrades.some((t) => new Date(t.expire_at).getTime() <= now);
    if (!expired || settlingRef.current) return;
    settlingRef.current = true;
    void (async () => {
      try {
        const sentAt = Date.now();
        const { data } = await supabase.functions.invoke("binary-trade", { body: { action: "settle" } });
        syncServerClock((data as any)?.server_now, Date.now() - sentAt);
        const settled = (data as any)?.settled ?? [];
        for (const item of settled) {
          const stake = Number(
            item.amount ?? activeTrades.find((t) => t.id === item.id)?.amount ?? 0,
          );
          if (item.status === "win") {
            playWinSound();
            setResult({ status: "win", value: Math.max(0, Number(item.payout ?? 0) - stake), demo: !!item.is_demo, key: Date.now() });
          } else if (item.status === "tie") {
            playTieSound();
            setResult({ status: "tie", value: 0, demo: !!item.is_demo, key: Date.now() });
          } else {
            playLossSound();
            setResult({ status: "loss", value: stake, demo: !!item.is_demo, key: Date.now() });
          }
        }
        await loadAccount();
      } finally {
        settlingRef.current = false;
      }
    })();
  }, [activeTrades, now, loadAccount]);

  const numericAmount = Number(amount) || 0;
  const potentialProfit = (numericAmount * payoutRate) / 100;

  // Clock-aligned expiry slots (Quotex style): each one lands on a candle close,
  // from the next minute out to five hours ahead.
  const expirySlots = useMemo(() => clockExpiryLadder(now), [now]);

  // Keep the chosen clock expiry valid as time rolls forward. Once the running
  // candle has less than 30s left, the next slot is selected automatically.
  useEffect(() => {
    localStorage.setItem("binary_expiry_mode", expiryMode);
    if (expiryMode !== "time") return;
    if (!expiryAt || expiryAt - nowMs() < PURCHASE_LOCK_SEC * 1000) {
      setExpiryAt(clockExpiryLadder(nowMs())[0]?.atMs ?? null);
    }
  }, [expiryMode, expiryAt, now]);

  const effectiveDuration =
    expiryMode === "time" && expiryAt
      ? Math.max(5, Math.round((expiryAt - now) / 1000))
      : duration;

  /** Seconds left before the selected clock expiry locks (purchase deadline). */
  const secondsToLock =
    expiryMode === "time" && expiryAt
      ? Math.round((expiryAt - now) / 1000) - PURCHASE_LOCK_SEC
      : null;
  const expiryLocked = secondsToLock !== null && secondsToLock <= 0;


  const stepAmount = (delta: number) => {
    const next = Math.max(1, Math.round((numericAmount + delta) * 100) / 100);
    setAmount(String(next));
  };

  const topUpDemo = async () => {
    const { data } = await (supabase as any).rpc("binary_demo_topup", { p_reset: true });
    const bal = Number((data as any)?.balance);
    if (Number.isFinite(bal)) setDemoBalance(bal);
    playTopupSound();
    toast({ title: "Demo balance topped up", description: "$10,000.00 practice funds added" });
  };

  const place = (direction: "HIGHER" | "LOWER") => {
    const lockedPrice = priceRef.current;
    // Anyone can browse and practise; only real-money trades need verification.
    if (!isDemo && !kycLoading && kycStatus !== "verified") { setKycOpen(true); return; }
    if (numericAmount < 1) { toast({ title: "Minimum trade is 1 USDT", variant: "destructive" }); return; }
    if (numericAmount > activeBalance) {
      toast({
        title: isDemo ? "Demo balance too low" : "Insufficient balance",
        description: isDemo ? "Tap top-up to refill your practice funds." : undefined,
        variant: "destructive",
      });
      return;
    }
    if (lockedPrice <= 0) { toast({ title: "Market loading", description: "Try again in a moment.", variant: "destructive" }); return; }

    // Purchase deadline: no new position in the last 30 seconds of the candle.
    if (expiryMode === "time" && expiryAt && expiryAt - nowMs() < PURCHASE_LOCK_SEC * 1000) {
      toast({
        title: "Purchase closed for this candle",
        description: "Trades lock 30 seconds before expiry — pick the next time.",
        variant: "destructive",
      });
      setExpiryAt(clockExpiryLadder(nowMs())[0]?.atMs ?? null);
      return;
    }

    // Instant feedback: lock the strike at the exact tick that was tapped,
    // draw it on the chart right away, then confirm with the server.
    const placedAt = nowMs();
    const ghostId = `ghost-${placedAt}`;
    // Expiry lands on a whole second so the countdown never shows a half tick.
    const expireMs =
      expiryMode === "time" && expiryAt
        ? expiryAt
        : Math.round((placedAt + duration * 1000) / 1000) * 1000;
    const tradeSeconds = Math.max(5, Math.round((expireMs - placedAt) / 1000));

    const expireAt = new Date(expireMs).toISOString();
    const ghost: BinaryTradeRow = {
      id: ghostId,
      coin_symbol: symbol,
      coin_name: getExternalAsset(symbol)?.name ?? marketCoin?.name ?? COIN_NAMES[symbol] ?? symbol,
      direction,
      amount: numericAmount,
      duration_seconds: tradeSeconds,
      payout_rate: payoutRate,
      entry_price: lockedPrice,
      exit_price: null,
      status: "pending",
      payout_amount: 0,
      expire_at: expireAt,
      created_at: new Date().toISOString(),
      is_demo: isDemo,
    };
    setGhosts((g) => [...g, ghost]);
    if (isDemo) setDemoBalance((b) => b - numericAmount);
    else setBalance((b) => b - numericAmount);
    playPlaceSound(direction);
    setPlacing(direction);

    void (async () => {
      try {
        const sentAt = Date.now();
        const { data, error } = await supabase.functions.invoke("binary-trade", {
          body: {
            action: "place",
            coin_symbol: symbol,
            coin_name: getExternalAsset(symbol)?.name ?? marketCoin?.name ?? COIN_NAMES[symbol] ?? symbol,
            direction,
            amount: numericAmount,
            duration: tradeSeconds,
            entry_price: lockedPrice,
            is_demo: isDemo,
            // The exact expiry the countdown on screen is already running to.
            client_expire_at: expireMs,
          },
        });
        syncServerClock((data as any)?.server_now, Date.now() - sentAt);
        if (error) {
          const status = (error as any)?.context?.status;
          if (status === 401) {
            // Stored login is no longer valid on the server: sign in again.
            await supabase.auth.signOut({ scope: "local" });
            toast({ title: "Session expired", description: "Please log in again to trade." });
            navigate("/auth");
            return;
          }
          throw error;
        }
        if (!(data as any)?.success) throw new Error((data as any)?.error ?? "Trade failed");
        await loadAccount();
      } catch (e: any) {
        toast({ title: "Trade failed", description: e.message ?? "Please try again", variant: "destructive" });
        await loadAccount();
      } finally {
        setGhosts((g) => g.filter((x) => x.id !== ghostId));
        setPlacing(null);
      }
    })();
  };

  // Auto-hide the result pill
  useEffect(() => {
    if (!result) return;
    const t = setTimeout(() => setResult(null), 2600);
    return () => clearTimeout(t);
  }, [result]);

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-background font-trade text-foreground">
      <div className="flex h-[100dvh] flex-col overflow-hidden pb-16">
        {/* Compact header: pair + live price + payout */}
        <header className="flex shrink-0 items-center gap-1.5 border-b border-border/50 px-2 py-2">
          <Button
            variant="ghost" size="icon" aria-label="Back"
            onClick={() => navigate("/dashboard")}
            className="h-8 w-7 shrink-0 text-muted-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <button
            onClick={() => setPickerOpen(true)}
            className="flex min-w-0 items-center gap-1 rounded-md border border-border/60 bg-card/50 px-1.5 py-1.5 text-left"
          >
            {marketCoin?.image && (
              <img src={marketCoin.image} alt="" className="h-5 w-5 rounded-full" />
            )}
            <span className="truncate font-trade-display text-[13px] font-semibold">
              {getExternalAsset(symbol)?.pair ?? symbol} <span className="text-primary">OTC</span>
            </span>
            <ChevronDown className="h-3 w-3 text-muted-foreground" />
          </button>
          <div
            className={`ml-auto font-trade-display text-base font-medium leading-none tabular-nums transition-colors ${
              rising ? "text-tradeBuy" : "text-tradeSell"
            }`}
          >
            {price > 0 ? fmtPrice(price, symbol) : "—"}
          </div>
          <button
            onClick={() => setBoardOpen(true)}
            aria-label="Leaderboard"
            className="shrink-0 rounded-md p-1.5 text-muted-foreground"
          >
            <Trophy className="h-4 w-4" />
          </button>
        </header>

        {/* Account switcher + market-driven payout */}
        <div className="flex shrink-0 items-center gap-2 border-b border-border/40 px-2 py-1.5">
          <button
            onClick={() => setAccountOpen((o) => !o)}
            className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold ${
              isDemo
                ? "border-amber-400/50 bg-amber-400/10 text-amber-300"
                : "border-border/60 bg-card/50 text-foreground"
            }`}
          >
            <Wallet className="h-3.5 w-3.5" />
            {isDemo ? "DEMO" : "LIVE"}
            <span className="tabular-nums">{fmtCompact(activeBalance)}</span>
            <ChevronDown className="h-3 w-3 opacity-70" />
          </button>
          {isDemo && (
            <button
              onClick={topUpDemo}
              className="flex items-center gap-1 rounded-md border border-border/60 bg-background/60 px-2 py-1 text-[11px] font-semibold text-muted-foreground"
            >
              <RefreshCw className="h-3 w-3" /> Top up
            </button>
          )}
          <div
            className={`ml-auto flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-semibold ${
              mood.tone === "up"
                ? "border-tradeBuy/40 bg-tradeBuy/10 text-tradeBuy"
                : mood.tone === "down"
                  ? "border-tradeSell/40 bg-tradeSell/10 text-tradeSell"
                  : "border-primary/40 bg-primary/10 text-primary"
            }`}
          >
            <span className="opacity-80">{mood.label}</span>
            <span className="tabular-nums">+{payoutRate}%</span>
          </div>
        </div>

        {accountOpen && (
          <div className="absolute inset-0 z-30" onClick={() => setAccountOpen(false)}>
            <div
              className="absolute left-2 top-[86px] w-60 rounded-lg border border-border bg-card p-1.5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => { setMode("live"); setAccountOpen(false); }}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left ${!isDemo ? "bg-primary/15" : ""}`}
              >
                <span className="text-sm font-medium">Live account</span>
                <span className="text-sm tabular-nums">{fmtCompact(balance)}</span>
              </button>
              <button
                onClick={() => { setMode("demo"); setAccountOpen(false); }}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left ${isDemo ? "bg-amber-400/15" : ""}`}
              >
                <span className="text-sm font-medium">Demo account</span>
                <span className="text-sm tabular-nums">{fmtCompact(demoBalance)}</span>
              </button>
              <div className="px-3 pb-1.5 pt-1 text-[10px] text-muted-foreground">
                Practice with unlimited demo funds — no verification needed.
              </div>
            </div>
          </div>
        )}

        {/* Chart takes the remaining height — no page scrolling */}
        <main className="relative min-h-0 flex-1">
          <BinaryLiveChart symbol={symbol} anchors={anchors} trades={activeTrades} livePrice={price} />
          {/* Slim floating result pill — never covers the candles */}
          {result && (
            <div
              key={result.key}
              className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 animate-fade-in"
            >
              <div
                className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[12px] font-semibold tabular-nums shadow-lg backdrop-blur-md ${
                  result.status === "win"
                    ? "border-tradeBuy/50 bg-tradeBuy/15 text-tradeBuy shadow-[0_0_20px_hsl(var(--trade-buy)/0.25)]"
                    : result.status === "tie"
                      ? "border-border/70 bg-card/80 text-muted-foreground"
                      : "border-tradeSell/50 bg-tradeSell/15 text-tradeSell shadow-[0_0_20px_hsl(var(--trade-sell)/0.2)]"
                }`}
              >
                {result.status === "win" ? (
                  <><TrendingUp className="h-3.5 w-3.5" />+{result.value.toFixed(2)}</>
                ) : result.status === "tie" ? (
                  <><Timer className="h-3.5 w-3.5" />Refunded</>
                ) : (
                  <><TrendingDown className="h-3.5 w-3.5" />−{result.value.toFixed(2)}</>
                )}
                <span className="opacity-70">{result.demo ? "demo" : "USDT"}</span>
              </div>
            </div>
          )}
        </main>

        {/* Quotex-style control dock */}
        <section className="shrink-0 space-y-2 border-t border-border/50 bg-card/40 px-3 pb-2 pt-2">
          <div className="flex items-center gap-2">
            {/* Expiry style: fixed countdown, or a real clock time like Quotex */}
            <div className="flex shrink-0 gap-0.5 rounded-lg border border-border/60 bg-background/60 p-0.5">
              {([
                { id: "duration", label: "Timer" },
                { id: "time", label: "Time" },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  onClick={() => setExpiryMode(m.id)}
                  className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                    expiryMode === m.id ? "bg-primary/20 text-primary" : "text-muted-foreground"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Live summary of what is selected right now */}
            <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-border/60 bg-background/60 px-2.5 py-1.5">
              <Timer className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="truncate text-[11px] font-semibold tabular-nums text-foreground">
                {expiryMode === "time" && expiryAt
                  ? formatZoneTime(expiryAt, zone, false)
                  : formatDurationLabel(duration)}
              </span>
              {expiryMode === "time" && secondsToLock !== null && (
                <span
                  className={`ml-auto shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-semibold tabular-nums ${
                    expiryLocked
                      ? "bg-tradeSell/15 text-tradeSell"
                      : "bg-primary/15 text-primary"
                  }`}
                >
                  {expiryLocked ? "locked" : `${formatDurationLabel(secondsToLock)} left`}
                </span>
              )}
            </div>

            <button
              onClick={() => setDrawerOpen(true)}
              className="shrink-0 rounded-lg border border-border/60 bg-background/60 px-3 py-2 text-[11px] font-semibold"
            >
              Trades ({activeTrades.length})
            </button>
          </div>

          {/* Expiry picker — one clean scrolling row, readable on every screen */}
          {expiryMode === "duration" ? (
            <div className="flex snap-x gap-1.5 overflow-x-auto rounded-lg border border-border/60 bg-background/60 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {DURATIONS.map((d) => (
                <button
                  key={d.seconds}
                  onClick={() => setDuration(d.seconds)}
                  className={`min-w-[46px] shrink-0 snap-start rounded-md px-2 py-1.5 text-[11px] font-semibold tabular-nums transition-colors ${
                    duration === d.seconds
                      ? "bg-primary/20 text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex snap-x gap-1.5 overflow-x-auto rounded-lg border border-border/60 bg-background/60 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {expirySlots.map((s) => (
                <button
                  key={s.atMs}
                  onClick={() => setExpiryAt(s.atMs)}
                  className={`min-w-[58px] shrink-0 snap-start rounded-md px-2 py-1 text-center transition-colors ${
                    expiryAt === s.atMs
                      ? "bg-primary/20 text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span className="block text-[11px] font-semibold tabular-nums leading-tight">
                    {formatZoneTime(s.atMs, zone, false)}
                  </span>
                  <span className="block text-[8px] tabular-nums leading-tight opacity-70">
                    {formatDurationLabel(s.inSeconds)}
                  </span>
                </button>
              ))}
            </div>
          )}


          <div className="flex items-center gap-1.5">
            <div className="flex flex-1 items-center rounded-md border border-border/60 bg-background/60">
              <button
                onClick={() => stepAmount(-5)}
                className="flex h-10 w-9 items-center justify-center text-muted-foreground"
                aria-label="Decrease amount"
              >
                <Minus className="h-4 w-4" />
              </button>
              <Input
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
                className="h-10 border-0 bg-transparent px-0 text-center font-mono text-base tabular-nums focus-visible:ring-0"
              />
              <button
                onClick={() => stepAmount(5)}
                className="flex h-10 w-9 items-center justify-center text-muted-foreground"
                aria-label="Increase amount"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <div className="flex shrink-0 gap-1">
              {QUICK_AMOUNTS.slice(0, 4).map((q) => (
                <button
                  key={q}
                  onClick={() => setAmount(String(q))}
                  className={`h-10 w-9 rounded-md border text-[11px] font-semibold tabular-nums ${
                    numericAmount === q
                      ? "border-primary/60 bg-primary/15 text-primary"
                      : "border-border/60 bg-background/60 text-muted-foreground"
                  }`}
                >
                  {q}
                </button>
              ))}
              <button
                onClick={() => setAmount(String(Math.floor(activeBalance * 100) / 100))}
                className="h-10 w-10 rounded-md border border-border/60 bg-background/60 text-[10px] font-semibold text-muted-foreground"
              >
                MAX
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button
              onClick={() => place("HIGHER")}
              disabled={placing !== null || expiryLocked}

              className="h-14 flex-col gap-0 rounded-lg bg-tradeBuy text-base font-bold text-tradeBuy-foreground hover:bg-tradeBuy/90 active:scale-[0.99]"
            >
              {placing === "HIGHER" ? <Loader2 className="h-5 w-5 animate-spin" /> : (
                <>
                  <span className="flex items-center gap-1.5"><TrendingUp className="h-4 w-4" />UP</span>
                  <span className="text-[10px] font-medium opacity-90">
                    +{potentialProfit.toFixed(2)} USDT
                  </span>
                </>
              )}
            </Button>
            <Button
              onClick={() => place("LOWER")}
              disabled={placing !== null || expiryLocked}
              className="h-14 flex-col gap-0 rounded-lg bg-tradeSell text-base font-bold text-tradeSell-foreground hover:bg-tradeSell/90 active:scale-[0.99]"
            >
              {placing === "LOWER" ? <Loader2 className="h-5 w-5 animate-spin" /> : (
                <>
                  <span className="flex items-center gap-1.5"><TrendingDown className="h-4 w-4" />DOWN</span>
                  <span className="text-[10px] font-medium opacity-90">
                    +{potentialProfit.toFixed(2)} USDT
                  </span>
                </>
              )}
            </Button>
          </div>
        </section>
      </div>

      {/* Trades drawer */}
      {drawerOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <div className="sheet-drop fixed inset-x-0 top-0 z-50 mx-auto flex max-h-[85dvh] max-w-lg flex-col rounded-b-2xl border border-border bg-card shadow-2xl pt-[env(safe-area-inset-top)]">
            <div className="flex items-center justify-between px-4 py-3">
              <div className="text-sm font-semibold">
                Your trades <span className="text-xs text-muted-foreground">({isDemo ? "demo" : "live"})</span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => navigate("/user-activity-history?tab=binary")}
                  className="rounded-full border border-border/60 px-3 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary/10"
                >
                  Full history
                </button>
                <button onClick={() => setDrawerOpen(false)} aria-label="Close" className="text-muted-foreground">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pb-6">
              {activeTrades.map((t) => {
                const remaining = Math.max(0, new Date(t.expire_at).getTime() - now);
                const progress = Math.min(100, 100 - (remaining / (t.duration_seconds * 1000)) * 100);
                const winning = t.direction === "HIGHER" ? price > t.entry_price : price < t.entry_price;
                return (
                  <div key={t.id} className="rounded-lg border border-border/60 bg-background/60 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`flex items-center gap-1 font-semibold ${t.direction === "HIGHER" ? "text-tradeBuy" : "text-tradeSell"}`}>
                        {t.direction === "HIGHER" ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                        {t.coin_symbol} OTC {t.direction}
                      </span>
                      <span className="flex items-center gap-1 tabular-nums text-muted-foreground">
                        <Timer className="h-3.5 w-3.5" />{(remaining / 1000).toFixed(1)}s
                      </span>
                    </div>
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${progress}%` }} />
                    </div>
                    <div className="mt-2 flex justify-between text-[11px] tabular-nums text-muted-foreground">
                      <span>Entry {fmtPrice(Number(t.entry_price), t.coin_symbol)}</span>
                      <span>Stake {Number(t.amount).toFixed(2)}</span>
                      <span className={winning ? "text-tradeBuy" : "text-tradeSell"}>{winning ? "In profit" : "Behind"}</span>
                    </div>
                  </div>
                );
              })}

              {settledTrades.length > 0 && (
                <div className="pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">History</div>
              )}
              {settledTrades.map((t) => (
                <div key={t.id} className="flex items-center gap-3 rounded-md border border-border/50 bg-background/40 p-3">
                  <div className={`flex h-8 w-8 items-center justify-center rounded-sm ${t.direction === "HIGHER" ? "bg-tradeBuy/10 text-tradeBuy" : "bg-tradeSell/10 text-tradeSell"}`}>
                    {t.direction === "HIGHER" ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{t.coin_symbol} OTC {t.direction}</div>
                    <div className="text-[11px] tabular-nums text-muted-foreground">
                      {fmtPrice(Number(t.entry_price), t.coin_symbol)} → {t.exit_price ? fmtPrice(Number(t.exit_price), t.coin_symbol) : "—"} · {t.duration_seconds}s · +{Number(t.payout_rate)}%
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-sm font-semibold tabular-nums ${t.status === "win" ? "text-tradeBuy" : t.status === "tie" ? "text-muted-foreground" : "text-tradeSell"}`}>
                      {t.status === "win" ? `+${(Number(t.payout_amount) - Number(t.amount)).toFixed(2)}` : t.status === "tie" ? "0.00" : `-${Number(t.amount).toFixed(2)}`}
                    </div>
                    <div className="text-[10px] uppercase text-muted-foreground">{t.status}</div>
                  </div>
                </div>
              ))}

              {modeTrades.length === 0 && ghosts.length === 0 && (
                <div className="py-10 text-center text-xs text-muted-foreground">No trades yet</div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Binary leaderboard */}
      {boardOpen && <BinaryLeaderboard onClose={() => setBoardOpen(false)} />}

      {/* Verification required only for real-money trades */}
      {kycOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-background/85 px-6 backdrop-blur-sm" onClick={() => setKycOpen(false)}>
          <div
            className="w-full max-w-xs space-y-3 rounded-2xl border border-border bg-card p-5 text-center shadow-2xl animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/15">
              <ShieldCheck className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-sm font-semibold">Complete verification first</h3>
            <p className="text-xs text-muted-foreground">
              Verify your identity to trade with real funds. You can keep practising on the demo account with unlimited funds.
            </p>
            <Button className="w-full" onClick={() => navigate("/kyc")}>Verify identity</Button>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => { setMode("demo"); setKycOpen(false); }}
            >
              Switch to demo
            </Button>
          </div>
        </div>
      )}

      {/* Pair picker */}
      {pickerOpen && (
        <>
          <div className="fixed inset-0 z-[90] bg-background/80 backdrop-blur-sm animate-fade-in" onClick={() => setPickerOpen(false)} />
          <div className="sheet-drop fixed inset-x-0 top-0 z-[95] mx-auto flex max-h-[88dvh] max-w-lg flex-col overflow-hidden rounded-b-2xl border border-border bg-card shadow-2xl pt-[env(safe-area-inset-top)]">
            <div className="shrink-0">
              <div className="flex justify-center pb-2 pt-3"><div className="h-1 w-10 rounded-full bg-muted" /></div>
              <div className="px-4 pb-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search crypto or forex pairs"
                    className="border-border bg-background pl-9"
                  />
                </div>
              </div>
              {!search.trim() && (
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 pb-3">
                  {CATEGORY_TABS.map((t) => (
                    <button
                      key={t.key}
                      onClick={() => setCategory(t.key)}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                        category === t.key
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted/60 text-muted-foreground"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              {availableCoins.map((c) => {
                const rate = computePayoutRate(
                  Number((c as any).price_change_percentage_24h ?? 0),
                  Number((btcCoin as any)?.price_change_percentage_24h ?? 0),
                );
                return (
                  <button
                    key={c.id}
                    onClick={() => { setSymbol(c.symbol.toUpperCase()); setPickerOpen(false); setSearch(""); }}
                    className="press-tap flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-muted/60"
                  >
                    <AssetLogo symbol={String(c.symbol)} image={c.image} size={32} />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium">{pairLabel(String(c.symbol))}</span>
                        <span className="rounded-sm bg-primary/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-primary">
                          OTC
                        </span>
                      </div>
                      <div className="text-[11px] text-muted-foreground">{c.name}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm tabular-nums">{fmtPrice(c.current_price, String(c.symbol))}</div>
                      <div className="text-[10px] font-semibold tabular-nums text-tradeBuy">+{rate}%</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      <BottomNavBar />
    </div>
  );
};

export default BinaryTrade;
