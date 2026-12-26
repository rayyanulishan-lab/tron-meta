/**
 * Logos and TradingView symbols for forex pairs, stocks and commodities.
 * UI-only: keeps supabase/functions/_shared/assets.ts free of browser assets.
 */

import { getExternalAsset } from "@/lib/assets";

/** ISO currency -> flag country code (flagcdn). */
export const CURRENCY_FLAG: Record<string, string> = {
  USD: "us", EUR: "eu", GBP: "gb", JPY: "jp", AUD: "au", CAD: "ca",
  CHF: "ch", NZD: "nz", SGD: "sg", IRR: "ir",
};

export const flagUrl = (ccy: string) => {
  const cc = CURRENCY_FLAG[ccy.toUpperCase()];
  return cc ? `https://flagcdn.com/w80/${cc}.png` : "";
};

/** Forex symbol -> [base, quote] currency codes. */
export const forexLegs = (symbol: string): [string, string] | null => {
  const s = symbol.toUpperCase();
  if (s.length !== 6) return null;
  const base = s.slice(0, 3);
  const quote = s.slice(3);
  if (!CURRENCY_FLAG[base] || !CURRENCY_FLAG[quote]) return null;
  return [base, quote];
};

/** Stock ticker -> company domain for the logo service. */
export const STOCK_DOMAIN: Record<string, string> = {
  AAPL: "apple.com",
  TSLA: "tesla.com",
  NVDA: "nvidia.com",
  MSFT: "microsoft.com",
  AMZN: "amazon.com",
  GOOGL: "abc.xyz",
  META: "meta.com",
  NFLX: "netflix.com",
  AMD: "amd.com",
  INTC: "intel.com",
  BA: "boeing.com",
  KO: "coca-cola.com",
};

/** Primary stock logo source (reliable, no API key). */
export const stockLogoUrl = (symbol: string) => {
  const s = symbol.toUpperCase();
  return STOCK_DOMAIN[s] ? `https://assets.parqet.com/logos/symbol/${s}?format=png&size=128` : "";
};

/** Fallback source used when the primary logo fails to load. */
export const stockLogoFallbackUrl = (symbol: string) => {
  const s = symbol.toUpperCase();
  return STOCK_DOMAIN[s] ? `https://financialmodelingprep.com/image-stock/${s}.png` : "";
};

/** Real-market TradingView symbols (used for the analysis chart). */
export const TV_SYMBOLS: Record<string, string> = {
  // Forex
  EURUSD: "FX:EURUSD", GBPUSD: "FX:GBPUSD", USDJPY: "FX:USDJPY", AUDUSD: "FX:AUDUSD",
  USDCAD: "FX:USDCAD", USDCHF: "FX:USDCHF", NZDUSD: "FX:NZDUSD", EURGBP: "FX:EURGBP",
  EURJPY: "FX:EURJPY", GBPJPY: "FX:GBPJPY", AUDJPY: "FX:AUDJPY", EURAUD: "FX:EURAUD",
  GBPCAD: "FX:GBPCAD", EURCAD: "FX:EURCAD", NZDJPY: "FX:NZDJPY", EURCHF: "FX:EURCHF",
  GBPAUD: "FX:GBPAUD", USDSGD: "FX:USDSGD", IRRUSD: "FX_IDC:IRRUSD",
  // Stocks
  AAPL: "NASDAQ:AAPL", TSLA: "NASDAQ:TSLA", NVDA: "NASDAQ:NVDA", MSFT: "NASDAQ:MSFT",
  AMZN: "NASDAQ:AMZN", GOOGL: "NASDAQ:GOOGL", META: "NASDAQ:META", NFLX: "NASDAQ:NFLX",
  AMD: "NASDAQ:AMD", INTC: "NASDAQ:INTC", BA: "NYSE:BA", KO: "NYSE:KO",
  // Commodities
  XAUUSD: "OANDA:XAUUSD", XAGUSD: "OANDA:XAGUSD", WTIUSD: "TVC:USOIL",
};

export const tradingViewSymbolFor = (symbol: string): string | undefined =>
  TV_SYMBOLS[String(symbol || "").toUpperCase()];

export const isRealMarketAsset = (symbol: string) => Boolean(getExternalAsset(symbol));
