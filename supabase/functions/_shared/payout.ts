/**
 * Market-condition driven payout rate (server copy).
 * NOTE: mirrored in src/lib/binaryPayout.ts — change BOTH files.
 */

export const PAYOUT_MIN = 70;
export const PAYOUT_MAX = 95;
export const PAYOUT_BASE = 85;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export const computePayoutRate = (coinChange24h: number, marketChange24h: number): number => {
  const coin = Number.isFinite(coinChange24h) ? coinChange24h : 0;
  const market = Number.isFinite(marketChange24h) ? marketChange24h : 0;
  const blended = market * 0.6 + coin * 0.4;
  const adjusted = PAYOUT_BASE + clamp(blended * 1.6, -15, 10);
  return Math.round(clamp(adjusted, PAYOUT_MIN, PAYOUT_MAX));
};

const HOSTS = ["https://api.binance.com", "https://data-api.binance.vision"];

/** 24h percent change for SYMBOLUSDT, or 0 when unavailable. */
export async function fetch24hChange(symbol: string): Promise<number> {
  for (const host of HOSTS) {
    try {
      const res = await fetch(`${host}/api/v3/ticker/24hr?symbol=${symbol}USDT`);
      if (!res.ok) continue;
      const body = await res.json();
      const pct = Number(body?.priceChangePercent);
      if (Number.isFinite(pct)) return pct;
    } catch {
      /* try next host */
    }
  }
  return 0;
}

/** Market-derived payout rate for a pair (BTC used as the broad-market proxy). */
export async function marketPayoutRate(symbol: string): Promise<number> {
  const [coin, market] = await Promise.all([
    fetch24hChange(symbol),
    symbol === "BTC" ? Promise.resolve(0) : fetch24hChange("BTC"),
  ]);
  return computePayoutRate(coin, symbol === "BTC" ? coin : market);
}
