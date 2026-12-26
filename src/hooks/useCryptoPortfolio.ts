import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCoinGecko } from "@/hooks/useCoinGecko";
import { fetchExternalQuotes, type ExternalQuote } from "@/lib/marketFeed";
import { assetCategory, getExternalAsset, type AssetCategory } from "@/lib/assets";

export interface CryptoAsset {
  id: string;
  coin_id: string;
  coin_symbol: string;
  coin_name: string;
  quantity: number;
  total_spent_usdt: number;
}

export interface PricedAsset extends CryptoAsset {
  price: number;
  image: string | null;
  value: number;
  avgPrice: number;
  pnl: number;
  pnlPercent: number;
  category: AssetCategory;
}

export function useCryptoPortfolio() {
  const [assets, setAssets] = useState<CryptoAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [quotes, setQuotes] = useState<Record<string, ExternalQuote>>({});
  const { coins, getCoinById } = useCoinGecko();

  const fetchAssets = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setAssets([]); setLoading(false); return; }
    const { data } = await (supabase as any)
      .from("user_crypto_assets")
      .select("*")
      .eq("user_id", user.id)
      .gt("quantity", 0);
    setAssets((data ?? []) as CryptoAsset[]);
    setLoading(false);
  }, []);

  useEffect(() => { void fetchAssets(); }, [fetchAssets]);

  // Live real-market prices for forex / stock / commodity holdings.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const next = await fetchExternalQuotes();
      if (!cancelled && Object.keys(next).length) setQuotes(next);
    };
    void load();
    const id = window.setInterval(load, 30000);
    return () => { cancelled = true; window.clearInterval(id); };
  }, []);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      channel = supabase
        .channel("crypto-assets-realtime")
        .on("postgres_changes", { event: "*", schema: "public", table: "user_crypto_assets", filter: `user_id=eq.${user.id}` }, () => void fetchAssets())
        .subscribe();
    })();
    return () => { if (channel) supabase.removeChannel(channel); };
  }, [fetchAssets]);

  const priced = useMemo<PricedAsset[]>(() => {
    return assets.map((a) => {
      const extSymbol = a.coin_id.startsWith("ext-")
        ? a.coin_id.slice(4).toUpperCase()
        : (getExternalAsset(a.coin_symbol)?.symbol ?? null);
      const ext = extSymbol ? getExternalAsset(extSymbol) : undefined;

      let price = 0;
      let image: string | null = null;
      if (ext) {
        price = quotes[ext.symbol]?.price ?? 0;
      } else {
        const coin = getCoinById(a.coin_id);
        price = coin?.current_price ?? 0;
        image = coin?.image ?? null;
      }

      const avgPrice = a.quantity > 0 ? a.total_spent_usdt / a.quantity : 0;
      // Before the live quote lands, fall back to cost basis so nothing reads as -100%.
      const effectivePrice = price > 0 ? price : avgPrice;
      const value = a.quantity * effectivePrice;
      const pnl = value - a.total_spent_usdt;
      const pnlPercent = a.total_spent_usdt > 0 ? (pnl / a.total_spent_usdt) * 100 : 0;
      return {
        ...a,
        price: effectivePrice,
        image,
        value,
        avgPrice,
        pnl,
        pnlPercent,
        category: ext ? ext.category : assetCategory(a.coin_symbol),
      };
    })
      .filter((a) => a.quantity > 1e-9)
      .sort((x, y) => y.value - x.value);
  }, [assets, getCoinById, coins, quotes]);

  const totalValue = useMemo(() => priced.reduce((s, a) => s + a.value, 0), [priced]);
  const totalCost = useMemo(() => priced.reduce((s, a) => s + a.total_spent_usdt, 0), [priced]);
  const totalPnl = totalValue - totalCost;
  const totalPnlPercent = totalCost > 0 ? (totalPnl / totalCost) * 100 : 0;

  return { assets: priced, loading, totalValue, totalCost, totalPnl, totalPnlPercent, refresh: fetchAssets };
}
