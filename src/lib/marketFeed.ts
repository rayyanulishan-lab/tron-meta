import { supabase } from "@/integrations/supabase/client";
import type { AnchorPoint } from "@/lib/otcEngine";

export interface ExternalQuote {
  price: number;
  prev: number;
  change: number;
}

let quoteCache: { data: Record<string, ExternalQuote>; time: number } = { data: {}, time: 0 };
let quoteRequest: Promise<Record<string, ExternalQuote>> | null = null;

/** Latest real price + 24h change for every forex / stock / commodity asset. */
export async function fetchExternalQuotes(force = false): Promise<Record<string, ExternalQuote>> {
  if (!force && Date.now() - quoteCache.time < 20_000 && Object.keys(quoteCache.data).length) {
    return quoteCache.data;
  }
  if (quoteRequest) return quoteRequest;

  quoteRequest = (async () => {
    try {
      const { data } = await supabase.functions.invoke("market-feed", { body: { action: "quotes" } });
      const quotes = ((data as { quotes?: Record<string, ExternalQuote> })?.quotes ?? {});
      if (Object.keys(quotes).length) quoteCache = { data: quotes, time: Date.now() };
      return quoteCache.data;
    } catch {
      return quoteCache.data;
    } finally {
      quoteRequest = null;
    }
  })();

  return quoteRequest;
}

/** Real-market anchor ladder for a forex / stock / commodity symbol. */
export async function fetchExternalAnchors(symbol: string): Promise<AnchorPoint[]> {
  try {
    const { data } = await supabase.functions.invoke("market-feed", {
      body: { action: "anchors", symbol },
    });
    const anchors = (data as { anchors?: AnchorPoint[] })?.anchors ?? [];
    return anchors.filter((a) => Number.isFinite(a.time) && Number.isFinite(a.price) && a.price > 0);
  } catch {
    return [];
  }
}
