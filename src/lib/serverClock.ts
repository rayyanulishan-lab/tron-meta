/**
 * Shared trading clock.
 *
 * Every countdown, candle and expiry on the trading screen reads the time from
 * here instead of the device clock. The offset between the device and the
 * server is learned from the server responses and applied smoothly, so a
 * running timer never jumps when a trade is confirmed or the tab is refreshed.
 */

let offset = 0;          // serverTime - deviceTime (ms), applied gradually
let targetOffset = 0;    // most recent measurement
let synced = false;

/** Current trading time in ms (device clock corrected towards the server). */
export function nowMs(): number {
  if (offset !== targetOffset) {
    // Glide at most 40ms per read so a correction is never visible as a jump.
    const diff = targetOffset - offset;
    const step = Math.sign(diff) * Math.min(Math.abs(diff), 40);
    offset += step;
  }
  return Date.now() + Math.round(offset);
}

/**
 * Feeds a server timestamp (ms) back into the clock.
 * `latencyMs` is the round trip of the request that produced it.
 */
export function syncServerClock(serverNow: unknown, latencyMs = 0): void {
  const t = Number(serverNow);
  if (!Number.isFinite(t) || t <= 0) return;
  const measured = t + latencyMs / 2 - Date.now();
  if (Math.abs(measured) > 5 * 60 * 1000) return; // nonsense reading, ignore
  targetOffset = measured;
  if (!synced) {
    // First reading snaps instantly: nothing is counting down yet.
    offset = measured;
    synced = true;
  }
}

export const clockSynced = () => synced;
