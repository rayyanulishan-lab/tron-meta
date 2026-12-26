import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CandlestickChart, TrendingDown, TrendingUp } from "lucide-react";
import TradingViewChart from "@/components/market/TradingViewChart";
import AssetLogo from "@/components/market/AssetLogo";
import { getExternalAsset } from "@/lib/assets";
import { tradingViewSymbolFor } from "@/lib/assetVisuals";
import { fetchExternalQuotes, type ExternalQuote } from "@/lib/marketFeed";

const CATEGORY_LABEL: Record<string, string> = {
  forex: "Forex",
  stocks: "Stocks",
  commodities: "Commodities",
};

/** Real market page for forex pairs, stocks and commodities (no OTC pricing here). */
const ExternalMarketDetail = () => {
  const { symbol = "" } = useParams<{ symbol: string }>();
  const navigate = useNavigate();
  const asset = useMemo(() => getExternalAsset(symbol), [symbol]);
  const [quote, setQuote] = useState<ExternalQuote | undefined>();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [symbol]);

  useEffect(() => {
    if (!asset) return;
    let cancelled = false;
    const load = async () => {
      const quotes = await fetchExternalQuotes();
      if (!cancelled) setQuote(quotes[asset.symbol]);
    };
    void load();
    const id = window.setInterval(load, 20000);
    return () => { cancelled = true; window.clearInterval(id); };
  }, [asset]);

  if (!asset) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
        <p className="text-muted-foreground">Market not found</p>
        <button onClick={() => navigate(-1)} className="market-detail-icon-button px-4 py-2 text-sm font-medium">
          Go Back
        </button>
      </div>
    );
  }

  const price = quote?.price ?? 0;
  const change = quote?.change ?? 0;
  const isUp = change >= 0;
  const priceText = price ? price.toFixed(asset.digits) : "—";
  const tvSymbol = tradingViewSymbolFor(asset.symbol);

  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="sticky top-0 z-50 border-b border-border/40 bg-background/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
          <button onClick={() => navigate(-1)} className="market-detail-icon-button shrink-0" aria-label="Go back">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <AssetLogo symbol={asset.symbol} size={28} />
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-foreground">{asset.pair}</h1>
              <p className="truncate text-[11px] text-muted-foreground">
                {asset.name} · {CATEGORY_LABEL[asset.category] ?? "Market"}
              </p>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className={`text-base font-bold tabular-nums ${isUp ? "text-[hsl(142,70%,45%)]" : "text-destructive"}`}>
              {priceText}
            </p>
            <span className={`text-[11px] font-semibold ${isUp ? "text-[hsl(142,70%,45%)]" : "text-destructive"}`}>
              {isUp ? "+" : ""}{change.toFixed(2)}%
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-2 px-2 py-2 sm:px-6 sm:py-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className={`text-2xl font-black tabular-nums sm:text-3xl ${isUp ? "text-[hsl(142,70%,45%)]" : "text-destructive"}`}>
              {priceText}
            </span>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Live real market price</span>
              <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${isUp ? "text-[hsl(142,70%,45%)]" : "text-destructive"}`}>
                {isUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {isUp ? "+" : ""}{change.toFixed(2)}%
              </span>
            </div>
          </div>
          <span className="rounded-full bg-primary/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-primary">
            Real market
          </span>
        </div>

        <TradingViewChart symbol={asset.symbol} tvSymbol={tvSymbol} />
      </main>

      {/* Real markets have no AI trading - only a direct spot buy action. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/40 bg-background/95 px-3 py-2.5 backdrop-blur-xl">
        <button
          onClick={() => navigate(`/spot?coin=ext-${asset.symbol}&side=BUY`)}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-bold transition hover:brightness-110"
          style={{ background: "var(--gradient-primary)", color: "hsl(260 20% 99%)" }}
        >
          <CandlestickChart className="h-4 w-4" />
          BUY {asset.pair}
        </button>
      </div>
    </div>
  );
};

export default ExternalMarketDetail;
