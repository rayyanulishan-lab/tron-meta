import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export interface CoinData {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  price_change_percentage_24h: number;
  total_volume: number;
  market_cap: number;
  market_cap_rank: number;
  circulating_supply: number;
  total_supply: number | null;
  ath: number;
  ath_date: string;
  high_24h: number;
  low_24h: number;
}

export type ChartTimeframe = "15m" | "1H" | "4H" | "1D" | "7D" | "1M" | "3M" | "1Y" | "ALL";

export const CHART_TIMEFRAMES: ChartTimeframe[] = ["15m", "1H", "4H", "1D", "7D", "1M", "3M", "1Y", "ALL"];

export interface ChartCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface ChartVolumeBar {
  time: number;
  value: number;
  color: string;
}

export interface CoinChartData {
  candles: ChartCandle[];
  volumes: ChartVolumeBar[];
}

type CoinDetailData = Record<string, unknown>;

interface MarketDataContextValue {
  coins: CoinData[];
  loading: boolean;
  error: string | null;
  lastUpdated: number;
  refresh: (force?: boolean) => Promise<void>;
  getCoinById: (coinId: string) => CoinData | undefined;
}

const API_URL =
  "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=false&price_change_percentage=24h";
const MARKET_STORAGE_KEY = "tronmeta-market-cache-v2";
const CACHE_TTL = 30_000;
const POLL_INTERVAL = 30_000;
const REQUEST_TIMEOUT = 7_000;
const DETAIL_TTL = 20_000;
const CHART_TTL = 15_000;
const MARKET_UP = "rgba(34, 195, 94, 0.5)";
const MARKET_DOWN = "rgba(239, 68, 68, 0.5)";

const FALLBACK_COINS: CoinData[] = [
  { id: "bitcoin", symbol: "btc", name: "Bitcoin", image: "https://coin-images.coingecko.com/coins/images/1/large/bitcoin.png", current_price: 0, price_change_percentage_24h: 0, total_volume: 0, market_cap: 0, market_cap_rank: 1, circulating_supply: 0, total_supply: 21_000_000, ath: 0, ath_date: "", high_24h: 0, low_24h: 0 },
  { id: "ethereum", symbol: "eth", name: "Ethereum", image: "https://coin-images.coingecko.com/coins/images/279/large/ethereum.png", current_price: 0, price_change_percentage_24h: 0, total_volume: 0, market_cap: 0, market_cap_rank: 2, circulating_supply: 0, total_supply: null, ath: 0, ath_date: "", high_24h: 0, low_24h: 0 },
  { id: "tether", symbol: "usdt", name: "Tether", image: "https://coin-images.coingecko.com/coins/images/325/large/Tether.png", current_price: 1, price_change_percentage_24h: 0, total_volume: 0, market_cap: 0, market_cap_rank: 3, circulating_supply: 0, total_supply: null, ath: 0, ath_date: "", high_24h: 1, low_24h: 1 },
  { id: "binancecoin", symbol: "bnb", name: "BNB", image: "https://coin-images.coingecko.com/coins/images/825/large/bnb-icon2_2x.png", current_price: 0, price_change_percentage_24h: 0, total_volume: 0, market_cap: 0, market_cap_rank: 4, circulating_supply: 0, total_supply: null, ath: 0, ath_date: "", high_24h: 0, low_24h: 0 },
  { id: "ripple", symbol: "xrp", name: "XRP", image: "https://coin-images.coingecko.com/coins/images/44/large/xrp-symbol-white-128.png", current_price: 0, price_change_percentage_24h: 0, total_volume: 0, market_cap: 0, market_cap_rank: 5, circulating_supply: 0, total_supply: null, ath: 0, ath_date: "", high_24h: 0, low_24h: 0 },
  { id: "solana", symbol: "sol", name: "Solana", image: "https://coin-images.coingecko.com/coins/images/4128/large/solana.png", current_price: 0, price_change_percentage_24h: 0, total_volume: 0, market_cap: 0, market_cap_rank: 6, circulating_supply: 0, total_supply: null, ath: 0, ath_date: "", high_24h: 0, low_24h: 0 },
  { id: "usd-coin", symbol: "usdc", name: "USDC", image: "https://coin-images.coingecko.com/coins/images/6319/large/USDC.png", current_price: 1, price_change_percentage_24h: 0, total_volume: 0, market_cap: 0, market_cap_rank: 7, circulating_supply: 0, total_supply: null, ath: 0, ath_date: "", high_24h: 1, low_24h: 1 },
  { id: "dogecoin", symbol: "doge", name: "Dogecoin", image: "https://coin-images.coingecko.com/coins/images/5/large/dogecoin.png", current_price: 0, price_change_percentage_24h: 0, total_volume: 0, market_cap: 0, market_cap_rank: 8, circulating_supply: 0, total_supply: null, ath: 0, ath_date: "", high_24h: 0, low_24h: 0 },
  { id: "tron", symbol: "trx", name: "TRON", image: "https://coin-images.coingecko.com/coins/images/1094/large/tron-logo.png", current_price: 0, price_change_percentage_24h: 0, total_volume: 0, market_cap: 0, market_cap_rank: 9, circulating_supply: 0, total_supply: null, ath: 0, ath_date: "", high_24h: 0, low_24h: 0 },
];

const CHART_CONFIG: Record<ChartTimeframe, { days: number | "max"; bucketMs: number }> = {
  "15m": { days: 2, bucketMs: 15 * 60 * 1000 },
  "1H": { days: 7, bucketMs: 60 * 60 * 1000 },
  "4H": { days: 30, bucketMs: 4 * 60 * 60 * 1000 },
  "1D": { days: 90, bucketMs: 24 * 60 * 60 * 1000 },
  "7D": { days: 180, bucketMs: 7 * 24 * 60 * 60 * 1000 },
  "1M": { days: 365, bucketMs: 30 * 24 * 60 * 60 * 1000 },
  "3M": { days: 365, bucketMs: 24 * 60 * 60 * 1000 },
  "1Y": { days: 365, bucketMs: 24 * 60 * 60 * 1000 },
  ALL: { days: "max", bucketMs: 30 * 24 * 60 * 60 * 1000 },
};

const MarketDataContext = createContext<MarketDataContextValue | null>(null);

const loadStoredCoins = () => {
  if (typeof window === "undefined") return { coins: [] as CoinData[], time: 0 };

  try {
    const raw = window.localStorage.getItem(MARKET_STORAGE_KEY);
    if (!raw) return { coins: [] as CoinData[], time: 0 };
    const parsed = JSON.parse(raw) as { coins?: CoinData[]; time?: number };
    return {
      coins: Array.isArray(parsed.coins) ? parsed.coins : [],
      time: typeof parsed.time === "number" ? parsed.time : 0,
    };
  } catch {
    return { coins: [] as CoinData[], time: 0 };
  }
};

const initialMarketCache = loadStoredCoins();
let _cachedCoins: CoinData[] = initialMarketCache.coins.length > 0 ? initialMarketCache.coins : FALLBACK_COINS;
let _lastFetchTime = initialMarketCache.time;
let _coinsRequest: Promise<CoinData[]> | null = null;
const _detailRequests = new Map<string, Promise<CoinDetailData>>();
const _chartRequests = new Map<string, Promise<CoinChartData>>();

const _detailCache = new Map<string, { data: CoinDetailData; time: number }>();
const _chartCache = new Map<string, { data: CoinChartData; time: number }>();

const persistCoins = (coins: CoinData[], time: number) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(MARKET_STORAGE_KEY, JSON.stringify({ coins, time }));
};

const bucketTime = (timestamp: number, bucketMs: number) => Math.floor(timestamp / bucketMs) * bucketMs;

const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

const toCandles = (prices: number[][], bucketMs: number) => {
  const grouped = new Map<number, { open: number; high: number; low: number; close: number }>();

  for (const [timestamp, price] of prices) {
    if (!isFiniteNumber(timestamp) || !isFiniteNumber(price)) continue;
    const bucket = bucketTime(timestamp, bucketMs);
    const existing = grouped.get(bucket);

    if (!existing) {
      grouped.set(bucket, { open: price, high: price, low: price, close: price });
      continue;
    }

    existing.high = Math.max(existing.high, price);
    existing.low = Math.min(existing.low, price);
    existing.close = price;
  }

  return [...grouped.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([time, values]) => ({
      time: Math.floor(time / 1000),
      open: values.open,
      high: values.high,
      low: values.low,
      close: values.close,
    }))
    .filter((item, index, items) => index === 0 || item.time !== items[index - 1].time);
};

const toVolumeBars = (volumes: number[][], candles: ChartCandle[], bucketMs: number) => {
  const grouped = new Map<number, number>();

  for (const [timestamp, volume] of volumes) {
    if (!isFiniteNumber(timestamp) || !isFiniteNumber(volume)) continue;
    const bucket = bucketTime(timestamp, bucketMs);
    grouped.set(bucket, (grouped.get(bucket) ?? 0) + volume);
  }

  return candles.map((candle) => ({
    time: candle.time,
    value: grouped.get(candle.time * 1000) ?? 0,
    color: candle.close >= candle.open ? MARKET_UP : MARKET_DOWN,
  }));
};

const requestCoins = async (force = false) => {
  if (!force && _cachedCoins.length > 0 && Date.now() - _lastFetchTime < CACHE_TTL) {
    return _cachedCoins;
  }

  if (_coinsRequest) return _coinsRequest;

  _coinsRequest = (async () => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
    let res: Response;

    try {
      res = await fetch(API_URL, { signal: controller.signal, cache: "no-store" });
    } finally {
      window.clearTimeout(timeoutId);
    }

    if (!res.ok) {
      if (res.status === 429 && _cachedCoins.length > 0) return _cachedCoins;
      throw new Error(`CoinGecko ${res.status}`);
    }

    const data: CoinData[] = await res.json();
    _cachedCoins = data;
    _lastFetchTime = Date.now();
    persistCoins(data, _lastFetchTime);
    return data;
  })();

  try {
    return await _coinsRequest;
  } finally {
    _coinsRequest = null;
  }
};

export function MarketDataProvider({ children }: { children: ReactNode }) {
  const [coins, setCoins] = useState<CoinData[]>(_cachedCoins);
  const [loading, setLoading] = useState(initialMarketCache.coins.length === 0);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState(_lastFetchTime);
  const mountedRef = useRef(true);

  const refresh = useCallback(async (force = false) => {
    if (!force && _cachedCoins.length > 0 && Date.now() - _lastFetchTime < CACHE_TTL) {
      if (mountedRef.current) {
        setCoins(_cachedCoins);
        setLoading(false);
        setLastUpdated(_lastFetchTime);
      }
      return;
    }

    if (_cachedCoins.length === 0 && mountedRef.current) setLoading(true);

    try {
      const nextCoins = await requestCoins(force);
      if (!mountedRef.current) return;
      setCoins(nextCoins);
      setError(null);
      setLastUpdated(_lastFetchTime);
    } catch (err) {
      if (!mountedRef.current) return;
      if (_cachedCoins.length > 0) setCoins(_cachedCoins);
      setError(err instanceof Error ? err.message : "Failed to load market data");
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refresh();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) void refresh(true);
    }, POLL_INTERVAL);

    const handleVisibility = () => {
      if (document.visibilityState === "visible" && navigator.onLine) void refresh();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("online", handleVisibility);

    return () => {
      mountedRef.current = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("online", handleVisibility);
    };
  }, [refresh]);

  const value = useMemo<MarketDataContextValue>(
    () => ({
      coins,
      loading,
      error,
      lastUpdated,
      refresh,
      getCoinById: (coinId: string) => coins.find((coin) => coin.id === coinId),
    }),
    [coins, loading, error, lastUpdated, refresh]
  );

  return <MarketDataContext.Provider value={value}>{children}</MarketDataContext.Provider>;
}

export function useCoinGecko(pollInterval = POLL_INTERVAL) {
  const context = useContext(MarketDataContext);

  if (!context) {
    throw new Error("useCoinGecko must be used within MarketDataProvider");
  }

  useEffect(() => {
    if (pollInterval === POLL_INTERVAL) return;

    const intervalId = window.setInterval(() => {
      void context.refresh(true);
    }, pollInterval);

    return () => window.clearInterval(intervalId);
  }, [context, pollInterval]);

  return context;
}

export async function fetchCoinDetail(coinId: string) {
  const cached = _detailCache.get(coinId);
  if (cached && Date.now() - cached.time < DETAIL_TTL) return cached.data;

  const inFlight = _detailRequests.get(coinId);
  if (inFlight) return inFlight;

  const request = (async () => {
    const res = await fetch(
      `https://api.coingecko.com/api/v3/coins/${coinId}?localization=false&tickers=false&community_data=false&developer_data=false`
    );

    if (!res.ok) {
      if (cached) return cached.data;
      throw new Error(`CoinGecko ${res.status}`);
    }

    const data = (await res.json()) as CoinDetailData;
    _detailCache.set(coinId, { data, time: Date.now() });
    return data;
  })();

  _detailRequests.set(coinId, request);

  try {
    return await request;
  } finally {
    _detailRequests.delete(coinId);
  }
}

export async function fetchCoinChart(coinId: string, timeframe: ChartTimeframe = "1H") {
  const key = `${coinId}_${timeframe}`;
  const cached = _chartCache.get(key);
  if (cached && Date.now() - cached.time < CHART_TTL) return cached.data;

  const inFlight = _chartRequests.get(key);
  if (inFlight) return inFlight;

  const config = CHART_CONFIG[timeframe];
  const query = new URLSearchParams({
    vs_currency: "usd",
    days: String(config.days),
  });

  const request = (async () => {
    const res = await fetch(`https://api.coingecko.com/api/v3/coins/${coinId}/market_chart?${query.toString()}`);

    if (!res.ok) {
      if (cached) return cached.data;
      throw new Error(`CoinGecko ${res.status}`);
    }

    const raw = (await res.json()) as { prices?: number[][]; total_volumes?: number[][] };
    const candles = toCandles(raw.prices ?? [], config.bucketMs);
    const volumes = toVolumeBars(raw.total_volumes ?? [], candles, config.bucketMs);

    if (candles.length === 0 && cached) return cached.data;

    const data = { candles, volumes };
    _chartCache.set(key, { data, time: Date.now() });
    return data;
  })();

  _chartRequests.set(key, request);

  try {
    return await request;
  } finally {
    _chartRequests.delete(key);
  }
}
