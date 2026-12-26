// Real market feed for forex, stocks and commodities.
//
// Everything is cached centrally in `market_feed_cache` so the chart in every
// browser and the settlement logic on the server read the exact same numbers.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { EXTERNAL_ASSETS, getExternalAsset } from "../_shared/assets.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const UA = { "User-Agent": "Mozilla/5.0 (compatible; TronMetaFeed/1.0)" };
const QUOTES_TTL_MS = 45_000;
const ANCHOR_TTL_MS = 60_000;

const db = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  { auth: { persistSession: false } },
);

interface CacheRow { payload: unknown; updated_at: string }

async function readCache(key: string, ttlMs: number): Promise<unknown | null> {
  const { data } = await db
    .from("market_feed_cache")
    .select("payload, updated_at")
    .eq("cache_key", key)
    .maybeSingle();
  const row = data as CacheRow | null;
  if (!row) return null;
  if (Date.now() - new Date(row.updated_at).getTime() > ttlMs) return null;
  return row.payload;
}

async function writeCache(key: string, payload: unknown): Promise<void> {
  await db
    .from("market_feed_cache")
    .upsert({ cache_key: key, payload, updated_at: new Date().toISOString() }, { onConflict: "cache_key" });
}

async function yahooChart(feed: string, range: string, interval: string) {
  const url =
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(feed)}?range=${range}&interval=${interval}`;
  const res = await fetch(url, { headers: UA });
  if (!res.ok) return null;
  const json = await res.json();
  return json?.chart?.result?.[0] ?? null;
}

/** Closing prices as {time(ms), price} points. */
function seriesFrom(result: unknown): Array<{ time: number; price: number }> {
  // deno-lint-ignore no-explicit-any
  const r = result as any;
  const ts: number[] = r?.timestamp ?? [];
  const closes: Array<number | null> = r?.indicators?.quote?.[0]?.close ?? [];
  const out: Array<{ time: number; price: number }> = [];
  for (let i = 0; i < ts.length; i++) {
    const p = closes[i];
    if (typeof p === "number" && Number.isFinite(p) && p > 0) {
      out.push({ time: ts[i] * 1000, price: p });
    }
  }
  return out;
}

function merge(...series: Array<Array<{ time: number; price: number }>>) {
  const map = new Map<number, number>();
  for (const s of series) for (const p of s) map.set(p.time, p.price);
  return [...map.entries()].map(([time, price]) => ({ time, price })).sort((a, b) => a.time - b.time);
}

async function buildQuotes() {
  const quotes: Record<string, { price: number; change: number; prev: number }> = {};
  const chunks: string[][] = [];
  const feeds = EXTERNAL_ASSETS.map((a) => a.feed!).filter(Boolean);
  for (let i = 0; i < feeds.length; i += 12) chunks.push(feeds.slice(i, i + 12));

  const byFeed = new Map<string, Array<{ symbol: string; invert: boolean }>>();
  for (const a of EXTERNAL_ASSETS) {
    if (!a.feed) continue;
    const list = byFeed.get(a.feed) ?? [];
    list.push({ symbol: a.symbol, invert: Boolean(a.invert) });
    byFeed.set(a.feed, list);
  }
  const uniqueFeeds = [...byFeed.keys()];
  chunks.length = 0;
  for (let i = 0; i < uniqueFeeds.length; i += 12) chunks.push(uniqueFeeds.slice(i, i + 12));

  for (const chunk of chunks) {
    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/spark?symbols=${
        chunk.map(encodeURIComponent).join(",")
      }&range=1d&interval=5m`;
      const res = await fetch(url, { headers: UA });
      if (!res.ok) continue;
      const json = await res.json();
      for (const feed of chunk) {
        // deno-lint-ignore no-explicit-any
        const row = (json as any)?.[feed];
        const closes: Array<number | null> = row?.close ?? [];
        const last = [...closes].reverse().find((c) => typeof c === "number" && Number.isFinite(c));
        const prev = Number(row?.previousClose ?? row?.chartPreviousClose ?? 0);
        const targets = byFeed.get(feed);
        if (!targets || typeof last !== "number" || !(last > 0)) continue;
        for (const t of targets) {
          const l = t.invert ? 1 / last : last;
          const pv = prev > 0 ? (t.invert ? 1 / prev : prev) : 0;
          quotes[t.symbol] = {
            price: l,
            prev: pv > 0 ? pv : l,
            change: pv > 0 ? ((l - pv) / pv) * 100 : 0,
          };
        }
      }
    } catch { /* skip chunk */ }
  }
  return quotes;
}

async function buildAnchors(symbol: string) {
  const asset = getExternalAsset(symbol);
  if (!asset?.feed) return [];
  const [d1, h1, m5, m1] = await Promise.all([
    yahooChart(asset.feed, "5y", "1d").catch(() => null),
    yahooChart(asset.feed, "6mo", "1h").catch(() => null),
    yahooChart(asset.feed, "1mo", "30m").catch(() => null),
    yahooChart(asset.feed, "5d", "5m").catch(() => null),
  ]);
  const merged = merge(seriesFrom(d1), seriesFrom(h1), seriesFrom(m5), seriesFrom(m1));
  return asset.invert ? merged.map((p) => ({ time: p.time, price: 1 / p.price })) : merged;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  try {
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const url = new URL(req.url);
    const action = String(body.action ?? url.searchParams.get("action") ?? "quotes");
    const symbol = String(body.symbol ?? url.searchParams.get("symbol") ?? "").toUpperCase();

    if (action === "quotes") {
      const cached = await readCache("quotes", QUOTES_TTL_MS);
      if (cached) {
        return new Response(JSON.stringify({ quotes: cached }), {
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }
      const quotes = await buildQuotes();
      if (Object.keys(quotes).length) await writeCache("quotes", quotes);
      return new Response(JSON.stringify({ quotes }), {
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    if (action === "anchors") {
      if (!getExternalAsset(symbol)) {
        return new Response(JSON.stringify({ anchors: [] }), {
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }
      const key = `anchors:${symbol}`;
      const cached = await readCache(key, ANCHOR_TTL_MS);
      if (cached) {
        return new Response(JSON.stringify({ anchors: cached }), {
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }
      const anchors = await buildAnchors(symbol);
      if (anchors.length) await writeCache(key, anchors);
      return new Response(JSON.stringify({ anchors }), {
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {
      status: 400,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
