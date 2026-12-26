import { useEffect, useMemo, useState } from "react";

interface LiveOrderBookProps {
  price: number;
  change24h: number;
  symbol: string;
}

interface Level {
  price: number;
  quantity: number;
  depth: number;
}

const formatPrice = (value: number) => {
  if (value >= 1000) return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (value >= 1) return value.toFixed(3);
  if (value >= 0.01) return value.toFixed(5);
  return value.toFixed(8);
};

const formatVolume = (value: number) => {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toFixed(2);
};

const buildLevels = (price: number) => {
  const safePrice = Math.max(price, 0.00000001);
  const step = safePrice * 0.00018;
  const liquidity = Math.max(80, Math.min(850_000_000, 18_000_000 / Math.sqrt(safePrice)));
  const create = (direction: 1 | -1, index: number): Level => {
    const pulse = 0.42 + Math.random() * 0.58;
    return {
      price: safePrice + direction * step * (index + 1),
      quantity: liquidity * pulse * (0.76 + index * 0.12),
      depth: 22 + Math.random() * 76,
    };
  };
  return {
    asks: Array.from({ length: 5 }, (_, index) => create(1, 4 - index)),
    bids: Array.from({ length: 5 }, (_, index) => create(-1, index)),
  };
};

const LiveOrderBook = ({ price, change24h, symbol }: LiveOrderBookProps) => {
  const [levels, setLevels] = useState(() => buildLevels(price));

  useEffect(() => {
    setLevels(buildLevels(price));
    const timer = window.setInterval(() => setLevels(buildLevels(price)), 1000);
    return () => window.clearInterval(timer);
  }, [price]);

  const turnover = useMemo(() => {
    const totalQuantity = [...levels.asks, ...levels.bids].reduce((sum, level) => sum + level.quantity, 0);
    return totalQuantity * Math.max(price, 1);
  }, [levels, price]);

  const rows = (items: Level[], kind: "ask" | "bid") => items.map((level, index) => (
    <div key={`${kind}-${index}`} className="relative grid h-6 grid-cols-[1fr_auto] items-center overflow-hidden px-1 font-mono text-[10px] tabular-nums sm:text-[11px]">
      <span
        className={`absolute inset-y-0 right-0 transition-transform duration-300 ease-out motion-reduce:transition-none ${kind === "ask" ? "bg-tradeSell/10" : "bg-tradeBuy/10"}`}
        style={{ width: `${level.depth}%`, transform: "translateZ(0)" }}
      />
      <span className={`relative ${kind === "ask" ? "text-tradeSell" : "text-tradeBuy"}`}>{formatPrice(level.price)}</span>
      <span className="relative pl-2 text-foreground">{formatVolume(level.quantity)}</span>
    </div>
  ));

  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
        <span>Price (USDT)</span><span>Qty ({symbol})</span>
      </div>
      <div aria-label="Live sell orders">{rows(levels.asks, "ask")}</div>
      <div className="my-1 border-y border-border/50 py-2">
        <div className={`font-mono text-lg font-medium tabular-nums ${change24h >= 0 ? "text-tradeBuy" : "text-tradeSell"}`}>{formatPrice(price)}</div>
        <div className="flex justify-between text-[10px] text-muted-foreground"><span>≈ ${formatPrice(price)}</span><span>Vol {formatVolume(turnover)}</span></div>
      </div>
      <div aria-label="Live buy orders">{rows(levels.bids, "bid")}</div>
      <div className="mt-2 flex h-7 items-center justify-between bg-muted/50 px-2 text-[10px] text-muted-foreground">
        <span>Market depth</span><span className="font-mono">1.0</span>
      </div>
    </div>
  );
};

export default LiveOrderBook;