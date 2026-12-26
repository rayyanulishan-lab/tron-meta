/**
 * Tradable asset catalogue.
 *
 * Crypto keeps using the Binance feed. Forex, stocks and commodities get their
 * real market price through the `market-feed` edge function (Yahoo Finance),
 * cached centrally so the chart in the browser and settlement on the server
 * always read the exact same anchor series.
 *
 * IMPORTANT: mirrored in supabase/functions/_shared/assets.ts — keep both in sync.
 */

export type AssetCategory = "crypto" | "forex" | "stocks" | "commodities";

export interface AssetDef {
  /** internal symbol used everywhere (trades, shaping, charts) */
  symbol: string;
  name: string;
  category: AssetCategory;
  /** Yahoo Finance ticker, only for non-crypto */
  feed?: string;
  /** decimals shown on the chart / price readouts */
  digits: number;
  /** display label, e.g. EUR/USD */
  pair: string;
  /** feed quotes the reciprocal pair; invert prices (e.g. IRR/USD from USDIRR=X) */
  invert?: boolean;
}

const fx = (symbol: string, pair: string, name: string, feed: string, digits = 5): AssetDef => ({
  symbol, pair, name, category: "forex", feed, digits,
});

export const FOREX_ASSETS: AssetDef[] = [
  fx("EURUSD", "EUR/USD", "Euro / US Dollar", "EURUSD=X"),
  fx("GBPUSD", "GBP/USD", "British Pound / US Dollar", "GBPUSD=X"),
  { ...fx("IRRUSD", "IRR/USD", "Iranian Rial / US Dollar", "USDIRR=X", 10), invert: true },
  fx("USDJPY", "USD/JPY", "US Dollar / Japanese Yen", "USDJPY=X", 3),
  fx("AUDUSD", "AUD/USD", "Australian Dollar / US Dollar", "AUDUSD=X"),
  fx("USDCAD", "USD/CAD", "US Dollar / Canadian Dollar", "USDCAD=X"),
  fx("USDCHF", "USD/CHF", "US Dollar / Swiss Franc", "USDCHF=X"),
  fx("NZDUSD", "NZD/USD", "New Zealand Dollar / US Dollar", "NZDUSD=X"),
  fx("EURGBP", "EUR/GBP", "Euro / British Pound", "EURGBP=X"),
  fx("EURJPY", "EUR/JPY", "Euro / Japanese Yen", "EURJPY=X", 3),
  fx("GBPJPY", "GBP/JPY", "British Pound / Japanese Yen", "GBPJPY=X", 3),
  fx("AUDJPY", "AUD/JPY", "Australian Dollar / Japanese Yen", "AUDJPY=X", 3),
  fx("EURAUD", "EUR/AUD", "Euro / Australian Dollar", "EURAUD=X"),
  fx("GBPCAD", "GBP/CAD", "British Pound / Canadian Dollar", "GBPCAD=X"),
  fx("EURCAD", "EUR/CAD", "Euro / Canadian Dollar", "EURCAD=X"),
  fx("NZDJPY", "NZD/JPY", "New Zealand Dollar / Japanese Yen", "NZDJPY=X", 3),
  fx("EURCHF", "EUR/CHF", "Euro / Swiss Franc", "EURCHF=X"),
  fx("GBPAUD", "GBP/AUD", "British Pound / Australian Dollar", "GBPAUD=X"),
  fx("USDSGD", "USD/SGD", "US Dollar / Singapore Dollar", "USDSGD=X"),
];

export const STOCK_ASSETS: AssetDef[] = [
  { symbol: "AAPL", pair: "AAPL", name: "Apple", category: "stocks", feed: "AAPL", digits: 2 },
  { symbol: "TSLA", pair: "TSLA", name: "Tesla", category: "stocks", feed: "TSLA", digits: 2 },
  { symbol: "NVDA", pair: "NVDA", name: "NVIDIA", category: "stocks", feed: "NVDA", digits: 2 },
  { symbol: "MSFT", pair: "MSFT", name: "Microsoft", category: "stocks", feed: "MSFT", digits: 2 },
  { symbol: "AMZN", pair: "AMZN", name: "Amazon", category: "stocks", feed: "AMZN", digits: 2 },
  { symbol: "GOOGL", pair: "GOOGL", name: "Alphabet", category: "stocks", feed: "GOOGL", digits: 2 },
  { symbol: "META", pair: "META", name: "Meta Platforms", category: "stocks", feed: "META", digits: 2 },
  { symbol: "NFLX", pair: "NFLX", name: "Netflix", category: "stocks", feed: "NFLX", digits: 2 },
  { symbol: "AMD", pair: "AMD", name: "AMD", category: "stocks", feed: "AMD", digits: 2 },
  { symbol: "INTC", pair: "INTC", name: "Intel", category: "stocks", feed: "INTC", digits: 2 },
  { symbol: "BA", pair: "BA", name: "Boeing", category: "stocks", feed: "BA", digits: 2 },
  { symbol: "KO", pair: "KO", name: "Coca-Cola", category: "stocks", feed: "KO", digits: 2 },
];

export const COMMODITY_ASSETS: AssetDef[] = [
  { symbol: "XAUUSD", pair: "XAU/USD", name: "Gold", category: "commodities", feed: "GC=F", digits: 2 },
  { symbol: "XAGUSD", pair: "XAG/USD", name: "Silver", category: "commodities", feed: "SI=F", digits: 3 },
  { symbol: "WTIUSD", pair: "WTI/USD", name: "Crude Oil", category: "commodities", feed: "CL=F", digits: 2 },
];

/** Every non-crypto asset served by the market-feed function. */
export const EXTERNAL_ASSETS: AssetDef[] = [...FOREX_ASSETS, ...STOCK_ASSETS, ...COMMODITY_ASSETS];

const BY_SYMBOL = new Map(EXTERNAL_ASSETS.map((a) => [a.symbol, a]));

export const getExternalAsset = (symbol: string): AssetDef | undefined =>
  BY_SYMBOL.get(String(symbol || "").toUpperCase());

export const isExternalSymbol = (symbol: string): boolean => BY_SYMBOL.has(String(symbol || "").toUpperCase());

export const assetCategory = (symbol: string): AssetCategory =>
  getExternalAsset(symbol)?.category ?? "crypto";

export const assetDigits = (symbol: string, price: number): number => {
  const asset = getExternalAsset(symbol);
  if (asset) return asset.digits;
  const a = Math.abs(price);
  if (a >= 1000) return 2;
  if (a >= 1) return 4;
  if (a >= 0.01) return 6;
  if (a >= 0.0001) return 8;
  return 10;
};
