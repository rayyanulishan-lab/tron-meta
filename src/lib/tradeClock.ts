/**
 * Shared trading clock helpers: worldwide timezone list, formatting and the
 * candle-aligned expiry times used by the Quotex-style "Time" expiry mode.
 */

export interface TradeZone {
  /** IANA zone id, or "auto" for the device zone. */
  id: string;
  label: string;
  city: string;
}

export const TZ_STORAGE_KEY = "binary_timezone";
export const TZ_EVENT = "binary-timezone-change";

/** Worldwide coverage, ordered west → east like professional terminals. */
export const TRADE_ZONES: TradeZone[] = [
  { id: "auto", label: "Device time", city: "Auto" },
  { id: "Pacific/Honolulu", label: "UTC-10", city: "Honolulu" },
  { id: "America/Anchorage", label: "UTC-9", city: "Anchorage" },
  { id: "America/Los_Angeles", label: "UTC-8", city: "Los Angeles" },
  { id: "America/Denver", label: "UTC-7", city: "Denver" },
  { id: "America/Chicago", label: "UTC-6", city: "Chicago" },
  { id: "America/New_York", label: "UTC-5", city: "New York" },
  { id: "America/Sao_Paulo", label: "UTC-3", city: "Sao Paulo" },
  { id: "UTC", label: "UTC+0", city: "UTC" },
  { id: "Europe/London", label: "UTC+0", city: "London" },
  { id: "Europe/Berlin", label: "UTC+1", city: "Berlin" },
  { id: "Europe/Athens", label: "UTC+2", city: "Athens" },
  { id: "Africa/Lagos", label: "UTC+1", city: "Lagos" },
  { id: "Africa/Cairo", label: "UTC+2", city: "Cairo" },
  { id: "Europe/Moscow", label: "UTC+3", city: "Moscow" },
  { id: "Asia/Riyadh", label: "UTC+3", city: "Riyadh" },
  { id: "Asia/Istanbul", label: "UTC+3", city: "Istanbul" },
  { id: "Asia/Dubai", label: "UTC+4", city: "Dubai" },
  { id: "Asia/Karachi", label: "UTC+5", city: "Karachi" },
  { id: "Asia/Kolkata", label: "UTC+5:30", city: "Kolkata" },
  { id: "Asia/Dhaka", label: "UTC+6", city: "Dhaka" },
  { id: "Asia/Bangkok", label: "UTC+7", city: "Bangkok" },
  { id: "Asia/Jakarta", label: "UTC+7", city: "Jakarta" },
  { id: "Asia/Singapore", label: "UTC+8", city: "Singapore" },
  { id: "Asia/Hong_Kong", label: "UTC+8", city: "Hong Kong" },
  { id: "Asia/Shanghai", label: "UTC+8", city: "Shanghai" },
  { id: "Asia/Tokyo", label: "UTC+9", city: "Tokyo" },
  { id: "Asia/Seoul", label: "UTC+9", city: "Seoul" },
  { id: "Australia/Sydney", label: "UTC+10", city: "Sydney" },
  { id: "Pacific/Auckland", label: "UTC+12", city: "Auckland" },
];

export const deviceZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};

/** Resolves "auto" to the device zone. */
export const resolveZone = (id: string): string => (id === "auto" ? deviceZone() : id);

export const readStoredZone = (): string => {
  try {
    return localStorage.getItem(TZ_STORAGE_KEY) || "auto";
  } catch {
    return "auto";
  }
};

export const storeZone = (id: string) => {
  try {
    localStorage.setItem(TZ_STORAGE_KEY, id);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent(TZ_EVENT, { detail: id }));
};

const partsCache = new Map<string, Intl.DateTimeFormat>();

const formatter = (zone: string, opts: Intl.DateTimeFormatOptions, key: string) => {
  const ck = `${zone}|${key}`;
  let f = partsCache.get(ck);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat("en-GB", { ...opts, timeZone: zone });
    } catch {
      f = new Intl.DateTimeFormat("en-GB", { ...opts, timeZone: "UTC" });
    }
    partsCache.set(ck, f);
  }
  return f;
};

/** Offset of a zone from UTC, in minutes, at the given instant (DST aware). */
export function zoneOffsetMinutes(zoneId: string, at: number = Date.now()): number {
  const zone = resolveZone(zoneId);
  const f = formatter(
    zone,
    {
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    },
    "offset",
  );
  const p: Record<string, string> = {};
  for (const part of f.formatToParts(new Date(at))) p[part.type] = part.value;
  const asUtc = Date.UTC(
    Number(p.year),
    Number(p.month) - 1,
    Number(p.day),
    Number(p.hour) === 24 ? 0 : Number(p.hour),
    Number(p.minute),
    Number(p.second),
  );
  return Math.round((asUtc - Math.floor(at / 1000) * 1000) / 60000);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** HH:mm:ss (or HH:mm) in the selected zone. */
export function formatZoneTime(ms: number, zoneId: string, withSeconds = true): string {
  const off = zoneOffsetMinutes(zoneId, ms);
  const d = new Date(ms + off * 60000);
  const base = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  return withSeconds ? `${base}:${pad(d.getUTCSeconds())}` : base;
}

/** Short label for the currently selected zone, e.g. "UTC+6 · Dhaka". */
export function zoneLabel(zoneId: string): string {
  const known = TRADE_ZONES.find((z) => z.id === zoneId);
  if (known && known.id !== "auto") return `${known.label} · ${known.city}`;
  const off = zoneOffsetMinutes(zoneId);
  const sign = off < 0 ? "-" : "+";
  const abs = Math.abs(off);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  const city = resolveZone(zoneId).split("/").pop()?.replace(/_/g, " ") ?? "Local";
  return `UTC${sign}${h}${m ? `:${pad(m)}` : ""} · ${city}`;
}

/** Seconds left in the current candle of `bucketSec`. */
export function secondsToCandleClose(nowMs: number, bucketSec: number): number {
  const s = nowMs / 1000;
  return Math.max(0, Math.ceil(Math.floor(s / bucketSec) * bucketSec + bucketSec - s));
}

/** mm:ss countdown. */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

export interface ExpirySlot {
  /** Absolute expiry, in epoch milliseconds (aligned to the clock). */
  atMs: number;
  /** Seconds from now until the expiry. */
  inSeconds: number;
}

/**
 * Trades may not be opened during the last 30 seconds of the running candle —
 * exactly like the purchase deadline on professional terminals.
 */
export const PURCHASE_LOCK_SEC = 30;

/** Compact human label for a duration in seconds: 5s, 90s → 1m 30s, 2h. */
export function formatDurationLabel(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  if (s < 3600) {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return r ? `${m}m ${r}s` : `${m}m`;
  }
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return m ? `${h}h ${m}m` : `${h}h`;
}

/**
 * Clock-aligned expiry slots, exactly like Quotex: each slot lands on a real
 * candle close (:00 of the minute for 1m steps) so the trade always settles
 * with the candle the trader is watching.
 */
export function upcomingExpiries(
  nowMs: number,
  stepSec = 60,
  count = 8,
  minLeadSec = PURCHASE_LOCK_SEC,
): ExpirySlot[] {
  const out: ExpirySlot[] = [];
  const nowSec = nowMs / 1000;
  let t = Math.ceil((nowSec + minLeadSec) / stepSec) * stepSec;
  while (out.length < count) {
    out.push({ atMs: t * 1000, inSeconds: Math.round(t - nowSec) });
    t += stepSec;
  }
  return out;
}

/**
 * The full clock ladder offered in "Time" mode: the next minutes first, then
 * wider clock times all the way out to five hours ahead. Every slot respects
 * the 30-second purchase deadline of the running candle.
 */
export function clockExpiryLadder(
  nowMs: number,
  minLeadSec = PURCHASE_LOCK_SEC,
): ExpirySlot[] {
  const nowSec = nowMs / 1000;
  const times = new Set<number>();

  // Next 6 whole minutes.
  let t = Math.ceil((nowSec + minLeadSec) / 60) * 60;
  for (let i = 0; i < 6; i++) times.add(t + i * 60);

  // Then wider, clock-rounded horizons.
  const horizons = [600, 900, 1800, 3600, 7200, 10800, 14400, 18000];
  for (const h of horizons) {
    const step = h >= 3600 ? 1800 : 300;
    times.add(Math.ceil((nowSec + h) / step) * step);
  }

  return [...times]
    .filter((x) => x - nowSec >= minLeadSec && x - nowSec <= 18000 + 1800)
    .sort((a, b) => a - b)
    .map((x) => ({ atMs: x * 1000, inSeconds: Math.round(x - nowSec) }));
}

