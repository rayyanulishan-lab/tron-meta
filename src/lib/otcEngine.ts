/**
 * Deterministic OTC market engine.
 *
 * OTC pairs track the real spot market (anchor = last closed 1m candle close from
 * the public market feed) but add a deterministic, hyper-volatile random walk on
 * top of it. Because the walk is a pure function of (symbol, timestamp), the chart
 * in the browser and the settlement logic on the server always produce the exact
 * same price for the same instant.
 *
 * IMPORTANT: this file is mirrored in supabase/functions/_shared/otc.ts.
 * Any change must be applied to BOTH files or chart and settlement will diverge.
 */

export interface AnchorPoint {
  /** close time of a 1m real-market candle, in ms */
  time: number;
  /** close price of that candle */
  price: number;
}

export const TICK_MS = 250;

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function rand(i: number, seed: number): number {
  let x = (i ^ seed) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 2246822507) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 3266489909) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return x / 4294967296;
}

function valueNoise(tMs: number, periodMs: number, seed: number): number {
  const p = tMs / periodMs;
  const i = Math.floor(p);
  const f = p - i;
  const s = f * f * (3 - 2 * f);
  const a = rand(i, seed);
  const b = rand(i + 1, seed);
  return (a + (b - a) * s) * 2 - 1;
}

/** Multi-octave walk: slow trend -> fast ticks. Amplitudes are % of anchor price. */
const OCTAVES: Array<{ p: number; a: number }> = [
  { p: 900000, a: 0.0016 },
  { p: 240000, a: 0.0011 },
  { p: 60000, a: 0.0007 },
  { p: 18000, a: 0.00042 },
  { p: 6000, a: 0.00022 },
  { p: 2500, a: 0.00009 },
  { p: 1000, a: 0.00003 },
];

/** Hard cap on how far an OTC price may drift from the real market price. */
const MAX_DEVIATION = 0.009;

export function otcNoise(symbol: string, tMs: number): number {
  const seed = hashSeed(symbol.toUpperCase());
  let n = 0;
  for (let i = 0; i < OCTAVES.length; i++) {
    n += valueNoise(tMs, OCTAVES[i].p, (seed + i * 7919) >>> 0) * OCTAVES[i].a;
  }
  // Very mild volatility bursts: keeps the walk alive without hyper spikes
  const burst = valueNoise(tMs, 30000, (seed + 104729) >>> 0);
  n *= 1 + Math.max(0, burst) * 0.12;
  // Keep the OTC quote hugging the real market price
  if (n > MAX_DEVIATION) n = MAX_DEVIATION;
  if (n < -MAX_DEVIATION) n = -MAX_DEVIATION;
  return n;
}

export function anchorAt(anchors: AnchorPoint[], tMs: number): number {
  if (!anchors.length) return 0;
  if (tMs <= anchors[0].time) return anchors[0].price;
  let lo = 0;
  let hi = anchors.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (anchors[mid].time <= tMs) lo = mid;
    else hi = mid - 1;
  }
  return anchors[lo].price;
}

export function roundPrice(p: number): number {
  return Number(p.toPrecision(10));
}

/**
 * Expiry shaping.
 *
 * A shaping event is published centrally (table `market_shaping`) for an exact
 * expiry instant of a pair. Around that instant the quote eases smoothly to a
 * few pips on one side of the strike and then eases back. Because the event is
 * the SAME row for everybody and the curve is a pure function of it, every
 * device renders the identical candle, wick and close.
 */
export interface ShapeEvent {
  symbol: string;
  expireMs: number;
  strike: number;
  /** +1 = close above the strike, -1 = close below it */
  side: number;
  windowMs: number;
  seed: string;
}

let shapeEvents: ShapeEvent[] = [];

export function setShapeEvents(list: ShapeEvent[]): void {
  shapeEvents = list.filter((e) => e.expireMs > 0 && e.strike > 0 && e.side !== 0);
}

export function getShapeEvents(): ShapeEvent[] {
  return shapeEvents;
}

/** Hard cap on how far shaping may bend the quote (fraction of price). */
const MAX_SHIFT = 0.004;

function shapeEps(ev: ShapeEvent): number {
  const seed = hashSeed(`${ev.seed}|${ev.expireMs}`);
  return 0.00035 * (0.7 + rand(3, seed) * 0.7);
}

function smoothstep(x: number): number {
  const c = x < 0 ? 0 : x > 1 ? 1 : x;
  return c * c * (3 - 2 * c);
}

function activeEvent(symbol: string, tMs: number): ShapeEvent | null {
  const sym = symbol.toUpperCase();
  let best: ShapeEvent | null = null;
  let bestDist = Infinity;
  for (const ev of shapeEvents) {
    if (ev.symbol !== sym) continue;
    const d = Math.abs(tMs - ev.expireMs);
    if (d > ev.windowMs) continue;
    if (d < bestDist) {
      best = ev;
      bestDist = d;
    }
  }
  return best;
}

/** Eases the raw quote toward the decided close side of the nearest expiry. */
export function shapeAt(symbol: string, tMs: number, base: number): number {
  const ev = activeEvent(symbol, tMs);
  if (!ev || !(base > 0)) return base;
  const w = tMs <= ev.expireMs
    ? smoothstep((tMs - (ev.expireMs - ev.windowMs)) / ev.windowMs)
    : 1 - smoothstep((tMs - ev.expireMs) / ev.windowMs);
  let target = ev.strike * (1 + ev.side * shapeEps(ev));
  const maxShift = base * MAX_SHIFT;
  const diff = target - base;
  if (Math.abs(diff) > maxShift) target = base + (diff > 0 ? maxShift : -maxShift);
  return base + (target - base) * w;
}

/** OTC price for a symbol at an exact instant. */
export function otcPrice(symbol: string, tMs: number, anchors: AnchorPoint[]): number {
  const t = Math.floor(tMs / TICK_MS) * TICK_MS;
  const anchor = anchorAt(anchors, t);
  if (!anchor) return 0;
  const raw = anchor * (1 + otcNoise(symbol, t));
  const base = raw > 0 ? raw : anchor;
  return roundPrice(shapeAt(symbol, t, base));
}

export interface OtcCandle {
  /** bucket start, in seconds */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

/** Builds OHLC candles from the tick function — identical on every device. */
export function otcCandles(
  symbol: string,
  anchors: AnchorPoint[],
  bucketSec: number,
  count: number,
  nowMs: number,
): OtcCandle[] {
  if (!anchors.length) return [];
  const bucketMs = bucketSec * 1000;
  const nowTick = Math.floor(nowMs / TICK_MS) * TICK_MS;
  const curStart = Math.floor(nowMs / bucketMs) * bucketMs;
  const stepTicks = Math.max(1, Math.round(bucketMs / TICK_MS / 40));
  const step = stepTicks * TICK_MS;
  const out: OtcCandle[] = [];

  for (let k = count - 1; k >= 0; k--) {
    const start = curStart - k * bucketMs;
    const end = Math.min(start + bucketMs - TICK_MS, nowTick);
    if (end < start) continue;
    // A candle always opens exactly where the previous one closed: the last tick
    // of the previous bucket. No gaps, no candle opening on top of another.
    const open = otcPrice(symbol, start - TICK_MS, anchors);
    let high = open;
    let low = open;
    for (let t = start; t <= end; t += step) {
      const p = otcPrice(symbol, t, anchors);
      if (p > high) high = p;
      if (p < low) low = p;
    }
    const close = otcPrice(symbol, end, anchors);
    if (!(open > 0) || !(close > 0)) continue;
    if (close > high) high = close;
    if (close < low) low = close;
    out.push({ time: Math.floor(start / 1000), open, high, low, close });
  }
  return out;
}

/** Fetches a real-market anchor series (candle closes) used by the OTC engine. */
export async function fetchAnchors(
  symbol: string,
  limit = 1000,
  interval = "1m",
): Promise<AnchorPoint[]> {
  const pair = `${symbol.toUpperCase()}USDT`;
  const hosts = ["https://api.binance.com", "https://data-api.binance.vision"];
  for (const host of hosts) {
    try {
      const res = await fetch(
        `${host}/api/v3/klines?symbol=${pair}&interval=${interval}&limit=${limit}`,
      );
      if (!res.ok) continue;
      const rows = (await res.json()) as unknown[][];
      const points = rows
        .map((r) => ({ time: Number(r[6]), price: parseFloat(String(r[4])) }))
        .filter((p) => Number.isFinite(p.time) && Number.isFinite(p.price) && p.price > 0);
      if (points.length) return points;
    } catch {
      /* try next host */
    }
  }
  return [];
}

/** Merges several anchor series (oldest first wins nothing — later, finer data wins). */
export function mergeAnchors(...series: AnchorPoint[][]): AnchorPoint[] {
  const map = new Map<number, number>();
  for (const s of series) for (const p of s) map.set(p.time, p.price);
  return [...map.entries()]
    .map(([time, price]) => ({ time, price }))
    .sort((a, b) => a.time - b.time);
}

/**
 * Deep history: years of real market structure behind the live tape.
 * 1d closes (~2.7y) + 4h (~166d) + 1h (~41d) + 1m (~16h) merged into a single
 * anchor ladder, so every timeframe shows real trends instead of a flat comb of
 * synthetic noise sitting on one static price.
 */
export async function fetchDeepAnchors(symbol: string): Promise<AnchorPoint[]> {
  const [d1, h4, h1, m1] = await Promise.all([
    fetchAnchors(symbol, 1000, "1d"),
    fetchAnchors(symbol, 1000, "4h"),
    fetchAnchors(symbol, 1000, "1h"),
    fetchAnchors(symbol, 1000, "1m"),
  ]);
  return mergeAnchors(d1, h4, h1, m1);
}
