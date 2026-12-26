import { useEffect, useMemo, useRef, useState } from "react";

export type LivePrice = {
  price: number;
  change24h: number; // percent
};

// Simple, robust live price hook using Binance combined streams (USDT pairs)
// Usage: const { prices, connected } = useLivePrices(["BTC", "ETH", ...])
export function useLivePrices(symbols: string[]) {
  const [prices, setPrices] = useState<Record<string, LivePrice>>({});
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef<number>(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const flushTimerRef = useRef<number | null>(null);
  const pendingPricesRef = useRef<Record<string, LivePrice>>({});

  // Normalize symbol list and build stream URL
  const streamUrl = useMemo(() => {
    const uniq = Array.from(new Set((symbols || []).filter(Boolean).map(s => s.toUpperCase()))).slice(0, 100);
    if (uniq.length === 0) return "";
    const streams = uniq
      .map(s => `${s.toLowerCase()}usdt@ticker`)
      .join("/");
    return `wss://stream.binance.com:9443/stream?streams=${streams}`;
  }, [symbols]);

  useEffect(() => {
    if (!streamUrl) {
      // No symbols -> ensure closed
      if (wsRef.current) {
        try { wsRef.current.close(); } catch {}
      }
      wsRef.current = null;
      setConnected(false);
      return;
    }

    // Close any existing socket before opening a new one
    if (wsRef.current) {
      try { wsRef.current.close(); } catch {}
      wsRef.current = null;
    }

    let stopped = false;
    const scheduleReconnect = () => {
      if (stopped || document.visibilityState === "hidden") return;
      const delay = Math.min(15_000, 1_000 * Math.pow(2, retryRef.current++)) + Math.random() * 500;
      reconnectTimerRef.current = window.setTimeout(connect, delay);
    };

    const flushPrices = () => {
      flushTimerRef.current = null;
      const pending = pendingPricesRef.current;
      pendingPricesRef.current = {};
      if (Object.keys(pending).length === 0) return;
      setPrices((previous) => ({ ...previous, ...pending }));
    };

    const queuePrice = (symbol: string, value: LivePrice) => {
      pendingPricesRef.current[symbol] = value;
      if (flushTimerRef.current === null) flushTimerRef.current = window.setTimeout(flushPrices, 120);
    };

    const connect = () => {
      if (stopped || document.visibilityState === "hidden") return;
      try {
        const ws = new WebSocket(streamUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          retryRef.current = 0;
          setConnected(true);
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            // Combined stream format: { stream: "btcusdt@ticker", data: {...} }
            const stream: string | undefined = msg?.stream;
            const data = msg?.data;
            if (!stream || !data) return;
            const base = stream.split("@")[0]; // e.g., btcusdt
            if (!base.endsWith("usdt")) return;
            const symbol = base.replace("usdt", "").toUpperCase();

            const price = parseFloat(data.c); // last price
            const change24h = parseFloat(data.P); // price change percent
            if (!isFinite(price) || !isFinite(change24h)) return;

            queuePrice(symbol, { price, change24h });
          } catch {}
        };

        ws.onclose = () => {
          setConnected(false);
          // Exponential backoff reconnection
          scheduleReconnect();
        };

        ws.onerror = () => {
          try { ws.close(); } catch {}
        };
      } catch {
        setConnected(false);
        scheduleReconnect();
      }
    };

    connect();

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (reconnectTimerRef.current !== null) window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
        wsRef.current?.close();
      } else if (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED) {
        retryRef.current = 0;
        connect();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      if (reconnectTimerRef.current !== null) window.clearTimeout(reconnectTimerRef.current);
      if (flushTimerRef.current !== null) window.clearTimeout(flushTimerRef.current);
      reconnectTimerRef.current = null;
      flushTimerRef.current = null;
      pendingPricesRef.current = {};
      if (wsRef.current) {
        try { wsRef.current.close(); } catch {}
        wsRef.current = null;
      }
    };
  }, [streamUrl]);

  return { prices, connected } as const;
}

export default useLivePrices;
