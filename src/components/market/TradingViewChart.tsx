import { useEffect, useRef, memo } from "react";

interface TradingViewChartProps {
  symbol: string; // e.g. "BTC", "ETH"
  /** Explicit TradingView symbol, e.g. "FX:EURUSD" — overrides the crypto mapping. */
  tvSymbol?: string;
}


// Coins NOT on Binance — use CRYPTO: prefix (USD pair) or other exchanges
const NON_BINANCE: Record<string, string> = {
  LEO: "BITFINEX:LEOUSD",
  CRO: "CRYPTO:CROUSD",
  OKB: "OKX:OKBUSDT",
  GT: "GATEIO:GTUSDT",
  KCS: "KUCOIN:KCSUSD",
  HT: "CRYPTO:HTUSD",
  FTT: "CRYPTO:FTTUSD",
  MX: "CRYPTO:MXUSD",
  HTX: "CRYPTO:HTXUSD",
  WBT: "CRYPTO:WBTUSD",
  // Stablecoins / pegged assets
  USDS: "BINANCE:USDCUSDT",
  USDD: "BYBIT:USDDUSDT",
  PYUSD: "CRYPTO:PYUSDUSD",
  USDTB: "BINANCE:USDCUSDT",
  USD0: "BYBIT:USD0USDC",
  GHO: "BINANCE:GHOUSDT",
  // Non-Binance coins
  HYPE: "BYBIT:HYPEUSDT",
  XMR: "KRAKEN:XMRUSD",
  PI: "OKX:PIUSDT",
  BGB: "BITGET:BGBUSDT",
  KAS: "BYBIT:KASUSDT",
  FLR: "BYBIT:FLRUSDT",
  BDX: "CRYPTO:BDXUSD",
  RAIN: "BYBIT:RAINUSDT",
  HASH: "CRYPTO:HASHUSD",
  // Tokens without TradingView data — show BTC as fallback so the chart doesn't break
  FIGR_HELOC: "BINANCE:BTCUSDT",
  CC: "BINANCE:BTCUSDT",
  M: "BINANCE:BTCUSDT",
  USYC: "BINANCE:USDCUSDT",
  BUIDL: "BINANCE:USDCUSDT",
  USDG: "BINANCE:USDCUSDT",
  USDF: "BINANCE:USDCUSDT",
  USDY: "BINANCE:USDCUSDT",
  JTRSY: "BINANCE:BTCUSDT",
  OUSG: "BINANCE:USDCUSDT",
  YLDS: "BINANCE:USDCUSDT",
  STABLE: "BINANCE:USDCUSDT",
  A7A5: "BINANCE:BTCUSDT",
};

const getTradingViewSymbol = (symbol: string): string => {
  const s = symbol.toUpperCase();
  if (s === "USDT") return "BINANCE:USDCUSDT";
  if (s === "USDC") return "BINANCE:USDCUSDT";
  if (s === "DAI") return "BINANCE:DAIUSDT";
  if (NON_BINANCE[s] !== undefined) return NON_BINANCE[s] || `CRYPTO:${s}USD`;
  return `BINANCE:${s}USDT`;
};

const TradingViewChart = memo(({ symbol, tvSymbol: tvOverride }: TradingViewChartProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef(`tradingview_${Date.now()}`);

  useEffect(() => {
    if (!containerRef.current) return;

    // Clear previous widget
    containerRef.current.innerHTML = "";

    const tvSymbol = tvOverride || getTradingViewSymbol(symbol);


    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.type = "text/javascript";
    script.async = true;
    script.innerHTML = JSON.stringify({
      autosize: true,
      symbol: tvSymbol,
      interval: "60",
      timezone: "Etc/UTC",
      theme: "dark",
      style: "1", // Candlestick
      locale: "en",
      backgroundColor: "rgba(0, 0, 0, 1)",
      gridColor: "rgba(255, 255, 255, 0.06)",
      hide_top_toolbar: false,
      hide_legend: false,
      allow_symbol_change: false,
      save_image: false,
      calendar: false,
      hide_volume: false,
      support_host: "https://www.tradingview.com",
      studies: ["STD;MA%1Cross"],
      withdateranges: true,
    });

    containerRef.current.appendChild(script);

    return () => {
      if (containerRef.current) {
        containerRef.current.innerHTML = "";
      }
    };
  }, [symbol, tvOverride]);

  return (
    <div className="relative overflow-hidden -mx-3 sm:mx-0 sm:rounded-lg sm:border sm:border-border/30" style={{ height: 'calc(100svh - 200px)', minHeight: '400px' }}>
      <div
        ref={containerRef}
        id={widgetId.current}
        className="tradingview-widget-container w-full h-full"
      />
    </div>
  );
});

TradingViewChart.displayName = "TradingViewChart";

export default TradingViewChart;
