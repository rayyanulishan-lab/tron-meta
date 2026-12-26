/** Technical indicators used by the binary chart analysis tools. */

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface LinePoint {
  time: number;
  value: number;
}

const closes = (c: Candle[]) => c.map((x) => x.close);

export function ema(candles: Candle[], period: number): LinePoint[] {
  if (candles.length < period) return [];
  const k = 2 / (period + 1);
  const out: LinePoint[] = [];
  let prev = 0;
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i].close;
    if (i < period - 1) {
      prev += c;
      continue;
    }
    if (i === period - 1) {
      prev = (prev + c) / period;
    } else {
      prev = c * k + prev * (1 - k);
    }
    out.push({ time: candles[i].time, value: prev });
  }
  return out;
}

/** EMA over a plain numeric series, aligned to the supplied times. */
function emaSeries(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let prev = 0;
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) {
      prev += values[i];
      continue;
    }
    if (i === period - 1) prev = (prev + values[i]) / period;
    else prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export function sma(candles: Candle[], period: number): LinePoint[] {
  if (candles.length < period) return [];
  const out: LinePoint[] = [];
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) sum -= candles[i - period].close;
    if (i >= period - 1) out.push({ time: candles[i].time, value: sum / period });
  }
  return out;
}

export function wma(candles: Candle[], period: number): LinePoint[] {
  if (candles.length < period) return [];
  const out: LinePoint[] = [];
  const denom = (period * (period + 1)) / 2;
  for (let i = period - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = 0; j < period; j++) sum += candles[i - period + 1 + j].close * (j + 1);
    out.push({ time: candles[i].time, value: sum / denom });
  }
  return out;
}

/** Hull moving average. */
export function hma(candles: Candle[], period: number): LinePoint[] {
  const half = Math.max(1, Math.round(period / 2));
  const sqrtP = Math.max(1, Math.round(Math.sqrt(period)));
  const wFull = wma(candles, period);
  const wHalf = wma(candles, half);
  if (!wFull.length) return [];
  const map = new Map(wHalf.map((p) => [p.time, p.value]));
  const raw: Candle[] = wFull
    .filter((p) => map.has(p.time))
    .map((p) => {
      const v = 2 * (map.get(p.time) as number) - p.value;
      return { time: p.time, open: v, high: v, low: v, close: v };
    });
  return wma(raw, sqrtP);
}

export function bollinger(
  candles: Candle[],
  period = 20,
  mult = 2,
): { upper: LinePoint[]; middle: LinePoint[]; lower: LinePoint[] } {
  const upper: LinePoint[] = [];
  const middle: LinePoint[] = [];
  const lower: LinePoint[] = [];
  if (candles.length < period) return { upper, middle, lower };
  for (let i = period - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += candles[j].close;
    const mean = sum / period;
    let variance = 0;
    for (let j = i - period + 1; j <= i; j++) variance += (candles[j].close - mean) ** 2;
    const sd = Math.sqrt(variance / period);
    const t = candles[i].time;
    middle.push({ time: t, value: mean });
    upper.push({ time: t, value: mean + mult * sd });
    lower.push({ time: t, value: mean - mult * sd });
  }
  return { upper, middle, lower };
}

/** Percentage envelope around an SMA. */
export function envelope(
  candles: Candle[],
  period = 20,
  pct = 0.6,
): { upper: LinePoint[]; lower: LinePoint[] } {
  const base = sma(candles, period);
  return {
    upper: base.map((p) => ({ time: p.time, value: p.value * (1 + pct / 100) })),
    lower: base.map((p) => ({ time: p.time, value: p.value * (1 - pct / 100) })),
  };
}

/** True range per candle. */
function trueRanges(candles: Candle[]): number[] {
  return candles.map((c, i) => {
    if (i === 0) return c.high - c.low;
    const pc = candles[i - 1].close;
    return Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
  });
}

export function atr(candles: Candle[], period = 14): LinePoint[] {
  if (candles.length <= period) return [];
  const tr = trueRanges(candles);
  const out: LinePoint[] = [];
  let prev = tr.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;
  out.push({ time: candles[period].time, value: prev });
  for (let i = period + 1; i < candles.length; i++) {
    prev = (prev * (period - 1) + tr[i]) / period;
    out.push({ time: candles[i].time, value: prev });
  }
  return out;
}

/** Keltner channel (EMA 20 +/- 1.5 ATR 10). */
export function keltner(
  candles: Candle[],
  period = 20,
  atrPeriod = 10,
  mult = 1.5,
): { upper: LinePoint[]; middle: LinePoint[]; lower: LinePoint[] } {
  const mid = ema(candles, period);
  const a = new Map(atr(candles, atrPeriod).map((p) => [p.time, p.value]));
  const upper: LinePoint[] = [];
  const lower: LinePoint[] = [];
  const middle: LinePoint[] = [];
  mid.forEach((p) => {
    const av = a.get(p.time);
    if (av === undefined) return;
    middle.push(p);
    upper.push({ time: p.time, value: p.value + mult * av });
    lower.push({ time: p.time, value: p.value - mult * av });
  });
  return { upper, middle, lower };
}

/** Donchian channel. */
export function donchian(
  candles: Candle[],
  period = 20,
): { upper: LinePoint[]; middle: LinePoint[]; lower: LinePoint[] } {
  const upper: LinePoint[] = [];
  const middle: LinePoint[] = [];
  const lower: LinePoint[] = [];
  for (let i = period - 1; i < candles.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      hi = Math.max(hi, candles[j].high);
      lo = Math.min(lo, candles[j].low);
    }
    const t = candles[i].time;
    upper.push({ time: t, value: hi });
    lower.push({ time: t, value: lo });
    middle.push({ time: t, value: (hi + lo) / 2 });
  }
  return { upper, middle, lower };
}

/** Parabolic SAR (rendered as a dotted line). */
export function psar(candles: Candle[], step = 0.02, max = 0.2): LinePoint[] {
  if (candles.length < 3) return [];
  const out: LinePoint[] = [];
  let up = candles[1].close >= candles[0].close;
  let sar = up ? candles[0].low : candles[0].high;
  let ep = up ? candles[1].high : candles[1].low;
  let af = step;
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    sar = sar + af * (ep - sar);
    if (up) {
      sar = Math.min(sar, candles[i - 1].low, candles[Math.max(0, i - 2)].low);
      if (c.low < sar) {
        up = false;
        sar = ep;
        ep = c.low;
        af = step;
      } else if (c.high > ep) {
        ep = c.high;
        af = Math.min(max, af + step);
      }
    } else {
      sar = Math.max(sar, candles[i - 1].high, candles[Math.max(0, i - 2)].high);
      if (c.high > sar) {
        up = true;
        sar = ep;
        ep = c.high;
        af = step;
      } else if (c.low < ep) {
        ep = c.low;
        af = Math.min(max, af + step);
      }
    }
    out.push({ time: c.time, value: sar });
  }
  return out;
}

/** SuperTrend line. */
export function supertrend(candles: Candle[], period = 10, mult = 3): LinePoint[] {
  const a = new Map(atr(candles, period).map((p) => [p.time, p.value]));
  const out: LinePoint[] = [];
  let trend = 1;
  let finalUpper = 0;
  let finalLower = 0;
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const av = a.get(c.time);
    if (av === undefined) continue;
    const mid = (c.high + c.low) / 2;
    const bu = mid + mult * av;
    const bl = mid - mult * av;
    finalUpper = finalUpper && c.close <= finalUpper ? Math.min(bu, finalUpper) : bu;
    finalLower = finalLower && c.close >= finalLower ? Math.max(bl, finalLower) : bl;
    if (c.close > finalUpper) trend = 1;
    else if (c.close < finalLower) trend = -1;
    out.push({ time: c.time, value: trend === 1 ? finalLower : finalUpper });
  }
  return out;
}

/** Ichimoku cloud lines (plotted without forward displacement). */
export function ichimoku(
  candles: Candle[],
  conv = 9,
  base = 26,
  spanB = 52,
): { tenkan: LinePoint[]; kijun: LinePoint[]; spanA: LinePoint[]; spanB: LinePoint[] } {
  const hl = (i: number, p: number) => {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - p + 1; j <= i; j++) {
      hi = Math.max(hi, candles[j].high);
      lo = Math.min(lo, candles[j].low);
    }
    return (hi + lo) / 2;
  };
  const tenkan: LinePoint[] = [];
  const kijun: LinePoint[] = [];
  const spanAOut: LinePoint[] = [];
  const spanBOut: LinePoint[] = [];
  for (let i = 0; i < candles.length; i++) {
    const t = candles[i].time;
    if (i >= conv - 1) tenkan.push({ time: t, value: hl(i, conv) });
    if (i >= base - 1) kijun.push({ time: t, value: hl(i, base) });
    if (i >= base - 1) spanAOut.push({ time: t, value: (hl(i, conv) + hl(i, base)) / 2 });
    if (i >= spanB - 1) spanBOut.push({ time: t, value: hl(i, spanB) });
  }
  return { tenkan, kijun, spanA: spanAOut, spanB: spanBOut };
}

export function rsi(candles: Candle[], period = 14): LinePoint[] {
  if (candles.length <= period) return [];
  const out: LinePoint[] = [];
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = candles[i].close - candles[i - 1].close;
    if (d >= 0) gain += d;
    else loss -= d;
  }
  gain /= period;
  loss /= period;
  const push = (i: number) => {
    const rs = loss === 0 ? 100 : gain / loss;
    const value = loss === 0 ? 100 : 100 - 100 / (1 + rs);
    out.push({ time: candles[i].time, value });
  };
  push(period);
  for (let i = period + 1; i < candles.length; i++) {
    const d = candles[i].close - candles[i - 1].close;
    gain = (gain * (period - 1) + Math.max(0, d)) / period;
    loss = (loss * (period - 1) + Math.max(0, -d)) / period;
    push(i);
  }
  return out;
}

/** MACD line, signal and histogram. */
export function macd(
  candles: Candle[],
  fast = 12,
  slow = 26,
  signal = 9,
): { macd: LinePoint[]; signal: LinePoint[]; hist: LinePoint[] } {
  const c = closes(candles);
  const f = emaSeries(c, fast);
  const s = emaSeries(c, slow);
  const line: LinePoint[] = [];
  const raw: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < candles.length; i++) {
    if (f[i] === null || s[i] === null) continue;
    const v = (f[i] as number) - (s[i] as number);
    line.push({ time: candles[i].time, value: v });
    raw.push(v);
    idx.push(i);
  }
  const sig = emaSeries(raw, signal);
  const signalOut: LinePoint[] = [];
  const hist: LinePoint[] = [];
  for (let i = 0; i < raw.length; i++) {
    if (sig[i] === null) continue;
    const t = candles[idx[i]].time;
    signalOut.push({ time: t, value: sig[i] as number });
    hist.push({ time: t, value: raw[i] - (sig[i] as number) });
  }
  return { macd: line, signal: signalOut, hist };
}

/** Stochastic oscillator %K / %D. */
export function stochastic(
  candles: Candle[],
  period = 14,
  smoothK = 3,
  smoothD = 3,
): { k: LinePoint[]; d: LinePoint[] } {
  const rawK: LinePoint[] = [];
  for (let i = period - 1; i < candles.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      hi = Math.max(hi, candles[j].high);
      lo = Math.min(lo, candles[j].low);
    }
    const denom = hi - lo || 1;
    rawK.push({ time: candles[i].time, value: ((candles[i].close - lo) / denom) * 100 });
  }
  const smooth = (src: LinePoint[], p: number) => {
    const out: LinePoint[] = [];
    let sum = 0;
    for (let i = 0; i < src.length; i++) {
      sum += src[i].value;
      if (i >= p) sum -= src[i - p].value;
      if (i >= p - 1) out.push({ time: src[i].time, value: sum / p });
    }
    return out;
  };
  const k = smooth(rawK, smoothK);
  return { k, d: smooth(k, smoothD) };
}

/** Williams %R. */
export function williamsR(candles: Candle[], period = 14): LinePoint[] {
  const out: LinePoint[] = [];
  for (let i = period - 1; i < candles.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      hi = Math.max(hi, candles[j].high);
      lo = Math.min(lo, candles[j].low);
    }
    const denom = hi - lo || 1;
    out.push({ time: candles[i].time, value: ((hi - candles[i].close) / denom) * -100 });
  }
  return out;
}

/** Commodity Channel Index. */
export function cci(candles: Candle[], period = 20): LinePoint[] {
  const out: LinePoint[] = [];
  const tp = candles.map((c) => (c.high + c.low + c.close) / 3);
  for (let i = period - 1; i < candles.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += tp[j];
    const mean = sum / period;
    let dev = 0;
    for (let j = i - period + 1; j <= i; j++) dev += Math.abs(tp[j] - mean);
    const md = dev / period || 1;
    out.push({ time: candles[i].time, value: (tp[i] - mean) / (0.015 * md) });
  }
  return out;
}

/** Rate of change momentum. */
export function momentum(candles: Candle[], period = 10): LinePoint[] {
  const out: LinePoint[] = [];
  for (let i = period; i < candles.length; i++) {
    const base = candles[i - period].close || 1;
    out.push({ time: candles[i].time, value: ((candles[i].close - base) / base) * 100 });
  }
  return out;
}

/** Average Directional Index. */
export function adx(candles: Candle[], period = 14): LinePoint[] {
  if (candles.length < period * 2) return [];
  const tr: number[] = [];
  const plus: number[] = [];
  const minus: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const p = candles[i - 1];
    const up = c.high - p.high;
    const down = p.low - c.low;
    plus.push(up > down && up > 0 ? up : 0);
    minus.push(down > up && down > 0 ? down : 0);
    tr.push(Math.max(c.high - c.low, Math.abs(c.high - p.close), Math.abs(c.low - p.close)));
  }
  const smoothArr = (src: number[]) => {
    const out: number[] = [];
    let prev = src.slice(0, period).reduce((a, b) => a + b, 0);
    out[period - 1] = prev;
    for (let i = period; i < src.length; i++) {
      prev = prev - prev / period + src[i];
      out[i] = prev;
    }
    return out;
  };
  const strS = smoothArr(tr);
  const plusS = smoothArr(plus);
  const minusS = smoothArr(minus);
  const dx: Array<{ i: number; v: number }> = [];
  for (let i = period - 1; i < tr.length; i++) {
    const t = strS[i] || 1;
    const pdi = (plusS[i] / t) * 100;
    const mdi = (minusS[i] / t) * 100;
    const denom = pdi + mdi || 1;
    dx.push({ i, v: (Math.abs(pdi - mdi) / denom) * 100 });
  }
  const out: LinePoint[] = [];
  if (dx.length < period) return out;
  let prev = dx.slice(0, period).reduce((a, b) => a + b.v, 0) / period;
  out.push({ time: candles[dx[period - 1].i + 1].time, value: prev });
  for (let i = period; i < dx.length; i++) {
    prev = (prev * (period - 1) + dx[i].v) / period;
    out.push({ time: candles[dx[i].i + 1].time, value: prev });
  }
  return out;
}

/** Volume-free VWAP approximation using typical price (session = loaded window). */
export function vwap(candles: Candle[]): LinePoint[] {
  const out: LinePoint[] = [];
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += (candles[i].high + candles[i].low + candles[i].close) / 3;
    out.push({ time: candles[i].time, value: sum / (i + 1) });
  }
  return out;
}
