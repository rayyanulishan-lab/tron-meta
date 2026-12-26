import { useState, memo, useCallback, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useCoinGecko, type CoinData } from "@/hooks/useCoinGecko";
import { useLivePrices } from "@/hooks/useLivePrices";
import { Star } from "lucide-react";
import { COMMODITY_ASSETS, FOREX_ASSETS, STOCK_ASSETS, type AssetDef } from "@/lib/assets";
import { fetchExternalQuotes, type ExternalQuote } from "@/lib/marketFeed";
import AssetLogo from "@/components/market/AssetLogo";


const TABS = ["Markets", "Crypto", "Forex", "Stocks", "Metals", "Favorites"];

const EXTERNAL_TABS: Record<string, AssetDef[]> = {
  Forex: FOREX_ASSETS,
  Stocks: STOCK_ASSETS,
  Metals: COMMODITY_ASSETS,
};

interface CryptoMarketListProps {
  searchQuery?: string;
}

interface CoinRowProps {
  coin: CoinData;
  livePrice?: number;
  liveChange?: number;
  isFav: boolean;
  onToggleFav: (id: string, e: React.MouseEvent) => void;
  onClick: () => void;
}

const CoinRow = memo(({ coin, livePrice, liveChange, isFav, onToggleFav, onClick }: CoinRowProps) => {
  const price = livePrice ?? coin.current_price;
  const change = liveChange ?? coin.price_change_percentage_24h ?? 0;
  const isPositive = change >= 0;

  return (
    <div
      onClick={onClick}
      className="market-row-glow grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 px-3 py-3 cursor-pointer group sm:px-4 sm:gap-3"
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <button onClick={(e) => onToggleFav(coin.id, e)} className="shrink-0 rounded-full p-0.5 transition-colors hover:bg-muted/80">
          <Star className={`h-3.5 w-3.5 transition-colors ${isFav ? "fill-[hsl(var(--binance))] text-[hsl(var(--binance))]" : "text-muted-foreground group-hover:text-foreground"}`} />
        </button>
        <img src={coin.image} alt={coin.name} width={24} height={24} className="w-6 h-6 rounded-full shrink-0" loading="lazy" decoding="async" />
      </div>
      <div className="min-w-0">
        <div className="font-semibold text-[13px] text-foreground leading-tight">
          {coin.symbol.toUpperCase()}
          <span className="text-muted-foreground font-normal ml-0.5 text-[11px]">/ USDT</span>
        </div>
        <div className="text-[11px] text-muted-foreground truncate leading-tight mt-0.5">{formatVolume(coin.total_volume)}</div>
      </div>
      <div className="text-right shrink-0">
        <div className="font-semibold text-[13px] text-foreground tabular-nums transition-colors duration-150">{formatPrice(price)}</div>
      </div>
      <div className="text-right shrink-0">
        <span className={`inline-flex items-center justify-center rounded px-2 py-1 text-[11px] font-bold min-w-[60px] transition-colors duration-300 ${isPositive ? "market-pill-up" : "market-pill-down"}`}>
          {isPositive ? "+" : ""}{change.toFixed(2)}%
        </span>
      </div>
    </div>
  );
}, (prev, next) => {
  // Custom equality: only re-render when price/change/fav actually changes
  return prev.livePrice === next.livePrice
    && prev.liveChange === next.liveChange
    && prev.isFav === next.isFav
    && prev.coin.id === next.coin.id
    && prev.coin.current_price === next.coin.current_price;
});

/** Row for a forex / stock / commodity asset, priced from the real market. */
const AssetRow = memo(({ asset, quote, isFav, onToggleFav, onClick }: { asset: AssetDef; quote?: ExternalQuote; isFav: boolean; onToggleFav: (id: string, e: React.MouseEvent) => void; onClick: () => void }) => {
  const change = quote?.change ?? 0;
  const isPositive = change >= 0;
  return (
    <div
      onClick={onClick}
      className="market-row-glow grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 px-3 py-3 cursor-pointer group sm:px-4 sm:gap-3"
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <button onClick={(e) => onToggleFav(`fx:${asset.symbol}`, e)} className="shrink-0 rounded-full p-0.5 transition-colors hover:bg-muted/80">
          <Star className={`h-3.5 w-3.5 transition-colors ${isFav ? "fill-[hsl(var(--binance))] text-[hsl(var(--binance))]" : "text-muted-foreground group-hover:text-foreground"}`} />
        </button>
        <AssetLogo symbol={asset.symbol} size={24} />
      </div>

      <div className="min-w-0">
        <div className="text-[13px] font-semibold leading-tight text-foreground">{asset.pair}</div>
        <div className="mt-0.5 truncate text-[11px] leading-tight text-muted-foreground">{asset.name}</div>
      </div>
      <div className="shrink-0 text-right">
        <div className="text-[13px] font-semibold tabular-nums text-foreground">
          {quote ? quote.price.toFixed(asset.digits) : "—"}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <span className={`inline-flex min-w-[60px] items-center justify-center rounded px-2 py-1 text-[11px] font-bold ${isPositive ? "market-pill-up" : "market-pill-down"}`}>
          {isPositive ? "+" : ""}{change.toFixed(2)}%
        </span>
      </div>
    </div>
  );
});

function formatPrice(price: number) {
  if (price >= 1000) return price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (price >= 1) return price.toFixed(2);
  if (price >= 0.01) return price.toFixed(4);
  return price.toFixed(6);
}

function formatVolume(vol: number) {
  if (vol >= 1e9) return `$${(vol / 1e9).toFixed(1)}B`;
  if (vol >= 1e6) return `$${(vol / 1e6).toFixed(1)}M`;
  if (vol >= 1e3) return `$${(vol / 1e3).toFixed(1)}K`;
  return `$${vol.toFixed(0)}`;
}

const SkeletonRow = () => (
  <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 px-3 py-3 sm:px-4 sm:gap-3">
    <div className="flex items-center gap-1.5">
      <div className="w-3.5 h-3.5 rounded bg-muted animate-pulse" />
      <div className="w-6 h-6 rounded-full bg-muted animate-pulse" />
    </div>
    <div className="space-y-1">
      <div className="w-16 h-3.5 rounded bg-muted animate-pulse" />
      <div className="w-12 h-2.5 rounded bg-muted animate-pulse" />
    </div>
    <div className="w-20 h-4 rounded bg-muted animate-pulse" />
    <div className="w-[60px] h-6 rounded bg-muted animate-pulse" />
  </div>
);

const CryptoMarketList = ({ searchQuery = "" }: CryptoMarketListProps) => {
  const [activeTab, setActiveTab] = useState("Markets");
  const [favorites, setFavorites] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem("crypto_favorites");
      return saved ? new Set(JSON.parse(saved)) : new Set<string>();
    } catch {
      return new Set<string>();
    }
  });
  const navigate = useNavigate();
  const { coins, loading, error, lastUpdated } = useCoinGecko();
  const [quotes, setQuotes] = useState<Record<string, ExternalQuote>>({});

  // Real forex / stock / commodity prices, refreshed on the shared market feed.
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

  // Extract all symbols for Binance WebSocket live prices
  const symbols = useMemo(() => coins.map(c => c.symbol.toUpperCase()), [coins]);
  const { prices: livePrices, connected } = useLivePrices(symbols);

  const toggleFavorite = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      localStorage.setItem("crypto_favorites", JSON.stringify([...next]));
      return next;
    });
  }, []);

  const handleTabClick = useCallback((tab: string) => {
    setActiveTab(tab);
  }, []);

  const ALL_EXTERNAL = useMemo(() => [...FOREX_ASSETS, ...STOCK_ASSETS, ...COMMODITY_ASSETS], []);
  const favoriteAssets = useMemo(() => {
    if (activeTab !== "Favorites") return [] as AssetDef[];
    const q = searchQuery.trim().toLowerCase();
    return ALL_EXTERNAL.filter(
      (a) => favorites.has(`fx:${a.symbol}`)
        && (!q || a.symbol.toLowerCase().includes(q) || a.name.toLowerCase().includes(q) || a.pair.toLowerCase().includes(q)),
    );
  }, [activeTab, ALL_EXTERNAL, favorites, searchQuery]);

  const filteredCoins = useMemo(() => {
    let nextCoins = activeTab === "Favorites" ? coins.filter((coin) => favorites.has(coin.id)) : coins;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      nextCoins = nextCoins.filter(
        (coin) => coin.symbol.toLowerCase().includes(q) || coin.name.toLowerCase().includes(q)
      );
    }

    return nextCoins;
  }, [activeTab, coins, favorites, searchQuery]);

  const externalAssets = useMemo(() => {
    const list = EXTERNAL_TABS[activeTab] ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (a) => a.symbol.toLowerCase().includes(q) || a.name.toLowerCase().includes(q) || a.pair.toLowerCase().includes(q),
    );
  }, [activeTab, searchQuery]);
  const isExternalTab = Boolean(EXTERNAL_TABS[activeTab]);
  const isMixedTab = activeTab === "Markets";

  // Markets tab: BTC, ETH first, then IRR/USD + major forex, metals, top stocks, then the rest.
  const mixedItems = useMemo(() => {
    if (!isMixedTab) return [] as Array<{ kind: "coin"; coin: CoinData } | { kind: "ext"; asset: AssetDef }>;
    const ext = (sym: string) => [...FOREX_ASSETS, ...STOCK_ASSETS, ...COMMODITY_ASSETS].find((a) => a.symbol === sym);
    const coin = (sym: string) => coins.find((c) => c.symbol.toUpperCase() === sym);
    const out: Array<{ kind: "coin"; coin: CoinData } | { kind: "ext"; asset: AssetDef }> = [];
    const usedCoins = new Set<string>();
    const usedExt = new Set<string>();
    const addC = (sym: string) => { const c = coin(sym); if (c && !usedCoins.has(c.id)) { usedCoins.add(c.id); out.push({ kind: "coin", coin: c }); } };
    const addE = (sym: string) => { const a = ext(sym); if (a && !usedExt.has(a.symbol)) { usedExt.add(a.symbol); out.push({ kind: "ext", asset: a }); } };
    addC("BTC"); addC("ETH"); addE("IRRUSD"); addE("EURUSD"); addE("XAUUSD"); addE("XAGUSD");
    addE("GBPUSD"); addC("BNB"); addC("SOL"); addE("USDJPY"); addE("AAPL"); addE("TSLA"); addC("XRP"); addE("NVDA");
    const restCoins = coins.filter((c) => !usedCoins.has(c.id) && c.symbol.toUpperCase() !== "USDT");
    const restExt = [...FOREX_ASSETS, ...STOCK_ASSETS, ...COMMODITY_ASSETS].filter((a) => !usedExt.has(a.symbol));
    const max = Math.max(restCoins.length, restExt.length);
    for (let i = 0; i < max; i++) {
      if (restCoins[i]) out.push({ kind: "coin", coin: restCoins[i] });
      if (restExt[i]) out.push({ kind: "ext", asset: restExt[i] });
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return out;
    return out.filter((it) => it.kind === "coin"
      ? it.coin.symbol.toLowerCase().includes(q) || it.coin.name.toLowerCase().includes(q)
      : it.asset.symbol.toLowerCase().includes(q) || it.asset.name.toLowerCase().includes(q) || it.asset.pair.toLowerCase().includes(q));
  }, [isMixedTab, coins, searchQuery]);

  const showSkeleton = loading && coins.length === 0 && !isExternalTab;

  return (
    <div className="market-panel overflow-hidden">
      {/* Tabs */}
      <div className="no-scrollbar flex items-center gap-1 overflow-x-auto px-4 pb-2 pt-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&::-webkit-scrollbar]:h-0 [&::-webkit-scrollbar]:w-0">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => handleTabClick(tab)}
            className={`px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors rounded-sm ${
              activeTab === tab
                ? "text-foreground border-b-2 border-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Connection indicator */}
      <div className="px-4 pb-2 flex items-center gap-1.5">
        <span className="text-xs text-muted-foreground">
          {showSkeleton
            ? "Connecting live prices..."
            : isMixedTab
              ? `${mixedItems.length} markets • Live`
              : isExternalTab
              ? `${externalAssets.length} markets • Live`
              : `${filteredCoins.length} coins • ${connected ? "Live" : "Refreshing"}`}
        </span>
        <div className={`w-1.5 h-1.5 rounded-full ${connected ? "bg-[hsl(var(--success))]" : "bg-[hsl(var(--binance))] animate-pulse"}`} />
      </div>

      {error && coins.length > 0 && (
        <div className="px-4 pb-2 text-[11px] text-muted-foreground">Using cached market data while the live feed reconnects.</div>
      )}

      {/* Header */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] px-3 py-2 text-[11px] text-muted-foreground border-b border-border/50 gap-2 sm:px-4 sm:gap-3">
        <span className="col-span-2">Name / Volume</span>
        <span className="text-right">Last Price</span>
        <span className="text-right">24h Chg%</span>
      </div>

      {showSkeleton && (
        <div className="divide-y divide-border/30">
          {Array.from({ length: 10 }).map((_, i) => (
            <SkeletonRow key={i} />
          ))}
        </div>
      )}

      {!showSkeleton && isExternalTab && (
        <div className="market-list divide-y divide-border/30">
          {externalAssets.length === 0 && (
            <div className="px-4 py-6 text-center text-sm text-muted-foreground">No results found.</div>
          )}
          {externalAssets.map((a) => (
            <AssetRow
              key={a.symbol}
              asset={a}
              quote={quotes[a.symbol]}
              isFav={favorites.has(`fx:${a.symbol}`)}
              onToggleFav={toggleFavorite}
              onClick={() => navigate(`/market/fx/${a.symbol}`)}
            />
          ))}
        </div>
      )}

      {!showSkeleton && isMixedTab && (
        <div className="market-list divide-y divide-border/30">
          {mixedItems.length === 0 && (
            <div className="px-4 py-6 text-center text-sm text-muted-foreground">No results found.</div>
          )}
          {mixedItems.map((it) => {
            if (it.kind === "ext") {
              return <AssetRow key={`x-${it.asset.symbol}`} asset={it.asset} quote={quotes[it.asset.symbol]} isFav={favorites.has(`fx:${it.asset.symbol}`)} onToggleFav={toggleFavorite} onClick={() => navigate(`/market/fx/${it.asset.symbol}`)} />;
            }
            const sym = it.coin.symbol.toUpperCase();
            return (
              <CoinRow
                key={it.coin.id}
                coin={it.coin}
                livePrice={livePrices[sym]?.price}
                liveChange={livePrices[sym]?.change24h}
                isFav={favorites.has(it.coin.id)}
                onToggleFav={toggleFavorite}
                onClick={() => navigate(`/market/${it.coin.id}`)}
              />
            );
          })}
        </div>
      )}

      {!showSkeleton && !isExternalTab && !isMixedTab && (
        <div className="market-list divide-y divide-border/30">
          {filteredCoins.length === 0 && favoriteAssets.length === 0 && !loading && (
            <div className="px-4 py-6 text-center text-sm text-muted-foreground">
              {activeTab === "Favorites" ? "No favorites yet. Tap the ★ to add markets." : "No results found."}
            </div>
          )}
          {favoriteAssets.map((a) => (
            <AssetRow
              key={`fav-${a.symbol}`}
              asset={a}
              quote={quotes[a.symbol]}
              isFav={true}
              onToggleFav={toggleFavorite}
              onClick={() => navigate(`/market/fx/${a.symbol}`)}
            />
          ))}
          {filteredCoins.map((coin) => {
            const sym = coin.symbol.toUpperCase();
            return (
              <CoinRow
                key={coin.id}
                coin={coin}
                livePrice={livePrices[sym]?.price}
                liveChange={livePrices[sym]?.change24h}
                isFav={favorites.has(coin.id)}
                onToggleFav={toggleFavorite}
                onClick={() => navigate(`/market/${coin.id}`)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CryptoMarketList;
