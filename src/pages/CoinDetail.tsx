import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  fetchCoinDetail,
  useCoinGecko,
} from "@/hooks/useCoinGecko";
import { useLivePrices } from "@/hooks/useLivePrices";
import { ArrowLeft, Loader2, TrendingDown, TrendingUp } from "lucide-react";
import TradingViewChart from "@/components/market/TradingViewChart";
import CoinStatsGrid from "@/components/market/CoinStatsGrid";
import CoinTradeBar from "@/components/market/CoinTradeBar";

const fmt = (n: number | null | undefined) => {
  if (n == null) return "—";
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1000) return `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (n >= 1) return `$${n.toFixed(2)}`;
  return `$${n.toFixed(6)}`;
};

const fmtSupply = (n: number | null | undefined) => {
  if (!n) return "—";
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
};

const stripHtml = (value: string) => value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

const formatCompactUsd = (n: number | null | undefined) => {
  if (n == null) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(n);
};

const CoinDetail = () => {
  const { coinId } = useParams<{ coinId: string }>();
  const navigate = useNavigate();
  const { coins, getCoinById } = useCoinGecko();
  const [coin, setCoin] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const marketCoin = useMemo(() => (coinId ? getCoinById(coinId) : undefined), [coinId, getCoinById, coins]);

  const loadCoin = useCallback(async () => {
    if (!coinId) return;
    setLoading(!marketCoin);
    try {
      const detail = await fetchCoinDetail(coinId);
      setCoin(detail);
    } catch (error) {
      console.error("Coin detail error:", error);
    } finally {
      setLoading(false);
    }
  }, [coinId, marketCoin]);

  // Always scroll to top on mount / coin change
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [coinId]);

  useEffect(() => {
    void loadCoin();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) void loadCoin();
    }, 30_000);
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && navigator.onLine) void loadCoin();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [loadCoin]);

  const md = coin?.market_data ?? {};
  const symbolUpper = (marketCoin?.symbol ?? coin?.symbol ?? "").toUpperCase();
  const symbols = useMemo(() => symbolUpper ? [symbolUpper] : [], [symbolUpper]);
  const { prices: livePrices } = useLivePrices(symbols);
  const liveData = livePrices[symbolUpper];
  const price = liveData?.price ?? marketCoin?.current_price ?? md?.current_price?.usd ?? 0;
  const change24h = liveData?.change24h ?? marketCoin?.price_change_percentage_24h ?? md?.price_change_percentage_24h ?? 0;
  const isUp = change24h >= 0;
  const aboutText = stripHtml(coin?.description?.en ?? "");
  const symbol = symbolUpper;
  const pairLabel = `${symbol}/USDT`;
  const stats = [
    { label: "24H High", value: fmt(marketCoin?.high_24h ?? md?.high_24h?.usd) },
    { label: "24H Low", value: fmt(marketCoin?.low_24h ?? md?.low_24h?.usd) },
    { label: "24H Volume", value: formatCompactUsd(marketCoin?.total_volume ?? md?.total_volume?.usd) },
    { label: "Market Cap", value: formatCompactUsd(marketCoin?.market_cap ?? md?.market_cap?.usd) },
    { label: "Circulating", value: fmtSupply(marketCoin?.circulating_supply ?? md?.circulating_supply) },
    { label: "Total Supply", value: fmtSupply(marketCoin?.total_supply ?? md?.total_supply) },
    { label: "All-Time High", value: fmt(marketCoin?.ath ?? md?.ath?.usd) },
    { label: "Rank", value: `#${marketCoin?.market_cap_rank ?? coin?.market_cap_rank ?? "—"}` },
  ];

  const handleBotTrade = useCallback(() => navigate("/bot-trade"), [navigate]);
  const handleSpotTrade = useCallback(() => navigate(`/spot?coin=${coinId}&side=BUY`), [navigate, coinId]);

  if (loading && !marketCoin && !coin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!coinId || (!marketCoin && !coin && !loading)) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Coin not found</p>
        <button onClick={() => navigate(-1)} className="market-detail-icon-button px-4 py-2 text-sm font-medium">
          Go Back
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24 sm:pb-10">
      {/* Compact Bybit-style header */}
      <header className="sticky top-0 z-50 border-b border-border/40 bg-background/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
          <button onClick={() => navigate(-1)} className="market-detail-icon-button shrink-0" aria-label="Go back">
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 min-w-0 flex-1">
            <img
              src={marketCoin?.image ?? coin?.image?.small}
              alt={coin?.name ?? marketCoin?.name ?? "Coin"}
              className="h-7 w-7 rounded-full shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-base font-bold text-foreground truncate">{pairLabel}</h1>
            </div>
          </div>

          <div className="text-right shrink-0">
            <p className={`text-base font-bold tabular-nums ${isUp ? "text-[hsl(142,70%,45%)]" : "text-destructive"}`}>
              {fmt(price)}
            </p>
            <span className={`text-[11px] font-semibold ${isUp ? "text-[hsl(142,70%,45%)]" : "text-destructive"}`}>
              {isUp ? "+" : ""}{change24h.toFixed(2)}%
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-2 py-1 sm:px-6 sm:py-4 space-y-2">
        {/* Price + 24H stats row (Bybit style) */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className={`text-2xl font-black tabular-nums sm:text-3xl ${isUp ? "text-[hsl(142,70%,45%)]" : "text-destructive"}`}>
              {fmt(price)}
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs text-muted-foreground">≈ {fmt(price)} USD</span>
              <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${isUp ? "text-[hsl(142,70%,45%)]" : "text-destructive"}`}>
                {isUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {isUp ? "+" : ""}{change24h.toFixed(2)}%
              </span>
            </div>
          </div>

          <div className="text-right text-[11px] space-y-0.5">
            <div className="flex items-center justify-end gap-2">
              <span className="text-muted-foreground">24h High</span>
              <span className="font-medium text-foreground tabular-nums">{fmt(marketCoin?.high_24h ?? md?.high_24h?.usd)}</span>
            </div>
            <div className="flex items-center justify-end gap-2">
              <span className="text-muted-foreground">24h Low</span>
              <span className="font-medium text-foreground tabular-nums">{fmt(marketCoin?.low_24h ?? md?.low_24h?.usd)}</span>
            </div>
            <div className="flex items-center justify-end gap-2">
              <span className="text-muted-foreground">24h Turnover</span>
              <span className="font-medium text-foreground tabular-nums">{formatCompactUsd(marketCoin?.total_volume ?? md?.total_volume?.usd)}</span>
            </div>
          </div>
        </div>

        {/* Chart */}
        <TradingViewChart symbol={symbol} />

        {/* Stats grid */}
        <CoinStatsGrid stats={stats} />

        {/* About */}
        {aboutText && (
          <section className="market-panel p-4">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">About {coin?.name ?? marketCoin?.name}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {aboutText.split(". ").slice(0, 6).join(". ")}.
            </p>
          </section>
        )}
      </main>

      {/* Fixed bottom trade bar */}
      <CoinTradeBar onBotTrade={handleBotTrade} onSpotTrade={handleSpotTrade} symbol={symbol} />
    </div>
  );
};

export default CoinDetail;
