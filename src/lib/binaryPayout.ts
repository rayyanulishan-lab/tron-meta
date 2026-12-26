/**
 * Market-condition driven payout rate.
 *
 * When the overall market (and the traded pair) trends up, the return rate rises;
 * when the market sells off, the return rate tightens. The edge function runs the
 * exact same formula server-side and clamps the result, so the UI always matches
 * what actually gets booked.
 *
 * NOTE: mirrored in supabase/functions/_shared/payout.ts — change BOTH files.
 */

export const PAYOUT_MIN = 70;
export const PAYOUT_MAX = 95;
export const PAYOUT_BASE = 85;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * @param coinChange24h  24h % change of the traded coin
 * @param marketChange24h 24h % change of the broad market (BTC is a good proxy)
 */
export const computePayoutRate = (coinChange24h: number, marketChange24h: number): number => {
  const coin = Number.isFinite(coinChange24h) ? coinChange24h : 0;
  const market = Number.isFinite(marketChange24h) ? marketChange24h : 0;
  // Market trend counts a bit more than the single pair.
  const blended = market * 0.6 + coin * 0.4;
  const adjusted = PAYOUT_BASE + clamp(blended * 1.6, -15, 10);
  return Math.round(clamp(adjusted, PAYOUT_MIN, PAYOUT_MAX));
};

export const marketMoodLabel = (rate: number): { label: string; tone: "up" | "flat" | "down" } => {
  if (rate >= 89) return { label: "Bullish market", tone: "up" };
  if (rate >= 82) return { label: "Steady market", tone: "flat" };
  return { label: "Bearish market", tone: "down" };
};
