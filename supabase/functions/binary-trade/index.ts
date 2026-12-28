import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  type AnchorPoint,
  fetchAnchors,
  otcPrice,
  setShapeEvents,
  type ShapeEvent,
} from "../_shared/otc.ts";
import { marketPayoutRate } from "../_shared/payout.ts";
import { isExternalSymbol } from "../_shared/assets.ts";

type OtcMode = "high_profit" | "high_loss" | "unpredictable";


/** Admin-configurable wins per 10 trades, per mode. */
const DEFAULT_RATIO: Record<OtcMode, number> = {
  high_profit: 8,
  high_loss: 3,
  unpredictable: 0,
};

const RATIO_KEY: Record<string, string> = {
  high_profit: "binary_win_ratio_profit",
  high_loss: "binary_win_ratio_loss",
};

// deno-lint-ignore no-explicit-any
async function readOtcConfig(db: any): Promise<{ mode: OtcMode; target: number }> {
  const { data } = await db
    .from("admin_settings")
    .select("key, value")
    .in("key", ["binary_otc_mode", "binary_win_ratio_profit", "binary_win_ratio_loss"]);

  const map = new Map<string, string>();
  for (const row of data ?? []) map.set(String(row.key), String(row.value ?? ""));

  const raw = map.get("binary_otc_mode") ?? "unpredictable";
  const mode: OtcMode = raw === "high_profit" || raw === "high_loss" ? raw : "unpredictable";
  if (mode === "unpredictable") return { mode, target: 0 };

  const wins = Number(map.get(RATIO_KEY[mode]));
  const perTen = Number.isFinite(wins) && wins >= 0 && wins <= 10 ? wins : DEFAULT_RATIO[mode];
  return { mode, target: perTen / 10 };
}

function seedRand(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}

/**
 * Recomputes the single, central shaping event for the expiry second a trade
 * lands in. Every real-money position expiring in that second votes with its
 * stake: the side holding the bigger capital decides where the candle closes
 * (mode "high_profit"), or the opposite side does (mode "high_loss"). The
 * admin's wins-per-10 ratio decides how often the majority actually gets its
 * way. Demo positions never vote. The event is public, so every device draws
 * the very same candle and settlement reads that same price.
 */
// deno-lint-ignore no-explicit-any
async function refreshShaping(db: any, symbol: string, expireMs: number): Promise<void> {
  const bucket = Math.floor(expireMs / 1000);
  const startIso = new Date(bucket * 1000).toISOString();
  const endIso = new Date(bucket * 1000 + 1000).toISOString();

  const drop = async () => {
    await db.from("market_shaping").delete().eq("coin_symbol", symbol).eq("expire_bucket", bucket);
  };

  const { mode, target } = await readOtcConfig(db);
  if (mode === "unpredictable") return await drop();

  const { data } = await db
    .from("binary_trades")
    .select("direction, amount, entry_price, duration_seconds")
    .eq("coin_symbol", symbol)
    .eq("status", "pending")
    .eq("is_demo", false)
    .gte("expire_at", startIso)
    .lt("expire_at", endIso);

  const rows = data ?? [];
  if (!rows.length) return await drop();

  let upAmt = 0, downAmt = 0, upStrike = 0, downStrike = 0;
  let minDuration = Number.POSITIVE_INFINITY;
  for (const r of rows) {
    const amt = Number(r.amount) || 0;
    const entry = Number(r.entry_price) || 0;
    if (amt <= 0 || entry <= 0) continue;
    minDuration = Math.min(minDuration, Number(r.duration_seconds) || 60);
    if (String(r.direction) === "HIGHER") {
      upAmt += amt;
      upStrike += amt * entry;
    } else {
      downAmt += amt;
      downStrike += amt * entry;
    }
  }
  if (upAmt === downAmt) return await drop();

  const majUp = upAmt > downAmt;
  const seed = `${symbol}|${bucket}`;
  // Ratio: how often the majority capital gets the close it wants.
  const favourMajority = seedRand(seed) < target ? 1 : -1;
  const side = majUp ? favourMajority : -favourMajority;
  const strike = majUp ? upStrike / upAmt : downStrike / downAmt;
  const windowMs = Math.min(10000, Math.max(3000, Math.round(minDuration * 1000 * 0.4)));

  await db.from("market_shaping").upsert(
    {
      coin_symbol: symbol,
      expire_bucket: bucket,
      expire_ms: bucket * 1000,
      strike,
      side,
      window_ms: windowMs,
      seed,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "coin_symbol,expire_bucket" },
  );

  // Housekeeping: drop events that are long gone.
  await db.from("market_shaping").delete().lt("expire_ms", Date.now() - 600000);
}

/** Loads the public shaping events for pairs into the shared price engine. */
// deno-lint-ignore no-explicit-any
async function loadShaping(db: any, symbols: string[]): Promise<void> {
  if (!symbols.length) return setShapeEvents([]);
  const { data } = await db
    .from("market_shaping")
    .select("coin_symbol, expire_ms, strike, side, window_ms, seed")
    .in("coin_symbol", symbols)
    .gte("expire_ms", Date.now() - 900000);


  const events: ShapeEvent[] = (data ?? []).map((r: Record<string, unknown>) => ({
    symbol: String(r.coin_symbol).toUpperCase(),
    expireMs: Number(r.expire_ms),
    strike: Number(r.strike),
    side: Number(r.side),
    windowMs: Number(r.window_ms),
    seed: String(r.seed),
  }));
  setShapeEvents(events);
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const VALID_DIRECTIONS = ["HIGHER", "LOWER"];
/** How far the client-locked entry price may deviate from the server price. */
const ENTRY_TOLERANCE = 0.006;

/**
 * Real-market anchors for forex / stocks / commodities, read from the same
 * cached rows the browsers use, so server and client price identically.
 */
// deno-lint-ignore no-explicit-any
async function fetchExternalAnchors(db: any, symbol: string): Promise<AnchorPoint[]> {
  const key = `anchors:${symbol.toUpperCase()}`;
  const { data } = await db
    .from("market_feed_cache")
    .select("payload")
    .eq("cache_key", key)
    .maybeSingle();
  const rows = (data?.payload ?? []) as AnchorPoint[];
  if (Array.isArray(rows) && rows.length) return rows as AnchorPoint[];

  // Cache miss: ask the market-feed function to build and store it.
  try {
    const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/market-feed`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
      },
      body: JSON.stringify({ action: "anchors", symbol }),
    });
    const body = await res.json();
    return (body?.anchors ?? []) as AnchorPoint[];
  } catch {
    return [];
  }
}

/** OTC price for a symbol at a given instant (anchored to the real market). */
async function fetchOtcPrice(
  symbol: string,
  atMs: number,
  cache: Map<string, AnchorPoint[]>,
  // deno-lint-ignore no-explicit-any
  db?: any,
): Promise<number | null> {
  let anchors = cache.get(symbol);
  if (!anchors) {
    anchors = isExternalSymbol(symbol) && db
      ? await fetchExternalAnchors(db, symbol)
      : await fetchAnchors(symbol, 10);
    if (!anchors.length) return null;
    cache.set(symbol, anchors);
  }
  const price = otcPrice(symbol, atMs, anchors);
  return Number.isFinite(price) && price > 0 ? price : null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const serviceClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    let payload: Record<string, unknown>;
    try {
      payload = await req.json();
    } catch {
      return json({ success: false, error: "Invalid request" }, 400);
    }

    const action = String(payload.action ?? "place");
    const anchorCache = new Map<string, AnchorPoint[]>();

    // ---------- QUOTE (public market-driven payout rate, no auth needed) ----------
    if (action === "quote") {
      const symbol = String(payload.coin_symbol ?? "").trim().toUpperCase();
      if (!/^[A-Z0-9]{2,15}$/.test(symbol)) {
        return json({ success: false, error: "Invalid coin" }, 400);
      }
      const rate = await marketPayoutRate(symbol);
      return json({ success: true, payout_rate: rate, server_now: Date.now() });
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ success: false, error: "Unauthorized" }, 401);
    const token = authHeader.replace("Bearer ", "");
    const { data: { user } } = await serviceClient.auth.getUser(token);
    if (!user) return json({ success: false, error: "Unauthorized" }, 401);

    // ---------- PLACE ----------
    if (action === "place") {
      const { data: restrict } = await serviceClient
        .rpc("account_restrictions", { _user_id: user.id })
        .maybeSingle();
      if (restrict?.banned) {
        return json({ success: false, error: "Your account is suspended. Contact support." }, 403);
      }
      if (restrict?.trading_locked) {
        return json({ success: false, error: "Trading is disabled on your account. Contact support." }, 403);
      }
      const symbol = String(payload.coin_symbol ?? "").trim().toUpperCase();

      const name = String(payload.coin_name ?? symbol).trim().slice(0, 60);
      const direction = String(payload.direction ?? "").toUpperCase();
      const amount = Number(payload.amount);
      const duration = Number(payload.duration);
      const isDemo = payload.is_demo === true;
      const clientPrice = Number(payload.entry_price);

      if (!/^[A-Z0-9]{2,15}$/.test(symbol)) {
        return json({ success: false, error: "Invalid coin" }, 400);
      }
      if (!VALID_DIRECTIONS.includes(direction)) {
        return json({ success: false, error: "Invalid direction" }, 400);
      }
      // Preset timers (5s … 5h), or any clock-aligned expiry chosen in "Time" mode.

      const validDuration =
        Number.isInteger(duration) && duration >= 5 && duration <= 21600;
      if (!validDuration) {
        return json({ success: false, error: "Invalid expiry time" }, 400);
      }
      if (!Number.isFinite(amount) || amount < 1) {
        return json({ success: false, error: "Minimum trade amount is 1 USDT" }, 400);
      }

      await loadShaping(serviceClient, [symbol]);
      const serverPrice = await fetchOtcPrice(symbol, Date.now(), anchorCache, serviceClient);
      if (!serverPrice) {
        return json({ success: false, error: "Market price unavailable for this pair" }, 400);
      }

      // Use the exact price the trader saw when they tapped, as long as it is
      // within a tight band of the server price. This makes the strike land on
      // the candle point they clicked instead of drifting with network latency.
      let entryPrice = serverPrice;
      if (Number.isFinite(clientPrice) && clientPrice > 0) {
        const drift = Math.abs(clientPrice - serverPrice) / serverPrice;
        if (drift <= ENTRY_TOLERANCE) entryPrice = clientPrice;
      }

      const payoutRate = await marketPayoutRate(symbol);

      const userClient = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_ANON_KEY") ?? "",
        { global: { headers: { Authorization: `Bearer ${token}` } } },
      );

      const { data, error } = await userClient.rpc("place_binary_trade", {
        p_coin_symbol: symbol,
        p_coin_name: name,
        p_direction: direction,
        p_amount: Math.round(amount * 100) / 100,
        p_duration: duration,
        p_entry_price: entryPrice,
        p_is_demo: isDemo,
        p_payout_rate: payoutRate,
        p_close_bias: 0,
      });

      if (error) return json({ success: false, error: error.message }, 400);
      if (!data?.success) return json({ success: false, error: data?.error ?? "Trade failed" }, 400);

      // Publish / refresh the central shaping event for this expiry second.
      let alignedExpireIso: string | undefined;
      try {
        let expireIso = data?.expire_at as string | undefined;
        const tradeId = (data?.trade_id ?? data?.id) as string | undefined;
        if (!expireIso && tradeId) {
          const { data: row } = await serviceClient
            .from("binary_trades")
            .select("expire_at")
            .eq("id", tradeId)
            .maybeSingle();
          expireIso = row?.expire_at as string | undefined;
        }
        let expireMs = expireIso ? new Date(expireIso).getTime() : Date.now() + duration * 1000;

        // Honour the countdown the trader actually saw: if their requested
        // expiry is within a few seconds of ours, keep theirs so the on-screen
        // timer never jumps when the server confirms the trade.
        const wanted = Number(payload.client_expire_at);
        if (
          tradeId &&
          Number.isFinite(wanted) &&
          Math.abs(wanted - expireMs) <= 5000 &&
          wanted > Date.now() + 1000
        ) {
          const iso = new Date(Math.round(wanted)).toISOString();
          const { error: upErr } = await serviceClient
            .from("binary_trades")
            .update({ expire_at: iso })
            .eq("id", tradeId);
          if (!upErr) {
            expireMs = wanted;
            alignedExpireIso = iso;
          }
        }

        await refreshShaping(serviceClient, symbol, expireMs);
      } catch {
        /* shaping is best-effort; the trade itself is already placed */
      }

      return json({
        success: true,
        ...data,
        ...(alignedExpireIso ? { expire_at: alignedExpireIso } : {}),
        server_now: Date.now(),
      });
    }

    // ---------- SETTLE (all expired pending trades of this user) ----------
    if (action === "settle") {
      const { data: pending } = await serviceClient
        .from("binary_trades")
        .select("id, coin_symbol, direction, entry_price, duration_seconds, expire_at, is_demo")
        .eq("user_id", user.id)
        .eq("status", "pending")
        .lte("expire_at", new Date().toISOString())
        .limit(20);

      const results: unknown[] = [];
      const symbols = [...new Set((pending ?? []).map((t: { coin_symbol: string }) => t.coin_symbol))];
      await loadShaping(serviceClient, symbols as string[]);

      for (const trade of pending ?? []) {
        // Settle on the OTC price at the exact expiry instant — the very same
        // quote every device rendered on the chart. Zero gap, always.
        const expireMs = new Date(trade.expire_at).getTime();
        const exitPrice = await fetchOtcPrice(trade.coin_symbol, expireMs, anchorCache, serviceClient);
        if (!exitPrice) continue;

        const { data, error } = await serviceClient.rpc("settle_binary_trade", {
          p_trade_id: trade.id,
          p_exit_price: exitPrice,
        });
        if (!error && data?.success) results.push({ id: trade.id, ...data });
      }

      return json({ success: true, settled: results, server_now: Date.now() });
    }

    return json({ success: false, error: "Unknown action" }, 400);
  } catch (e) {
    return json({ success: false, error: e instanceof Error ? e.message : "Unexpected error" }, 500);
  }
});
