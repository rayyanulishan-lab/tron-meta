import { useCallback, useEffect, useRef, useState, memo } from "react";
import { getExternalAsset } from "@/lib/assets";
import {
  ColorType,
  CrosshairMode,
  createChart,
  LineStyle,
  type CandlestickData,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type Logical,
  type UTCTimestamp,
} from "lightweight-charts";
import {
  BarChart3,
  Check,
  ChevronDown,

  Clock3,
  Eraser,
  Globe2,
  LineChart,
  Loader2,
  Minus,
  MousePointer2,
  MoveUpRight,
  PenLine,
  Pencil,
  Ruler,
  SlidersHorizontal,
  Square,
  Trash2,
  TrendingUp,
  Undo2,
} from "lucide-react";
import { otcCandles, TICK_MS, type AnchorPoint } from "@/lib/otcEngine";
import { nowMs } from "@/lib/serverClock";
import { useTradeZone } from "@/hooks/useTradeZone";
import {
  formatCountdown,
  formatZoneTime,
  secondsToCandleClose,
  TRADE_ZONES,
  zoneLabel,
  zoneOffsetMinutes,
} from "@/lib/tradeClock";
import {
  adx,
  atr,
  bollinger,
  cci,
  donchian,
  ema,
  envelope,
  hma,
  ichimoku,
  keltner,
  macd,
  momentum,
  psar,
  rsi,
  sma,
  stochastic,
  supertrend,
  vwap,
  williamsR,
  wma,
  type Candle,
  type LinePoint,
} from "@/lib/indicators";

export interface ChartTrade {
  id: string;
  direction: "HIGHER" | "LOWER";
  entry_price: number;
  expire_at: string;
  amount: number;
}

interface BinaryLiveChartProps {
  symbol: string;
  anchors: AnchorPoint[];
  trades: ChartTrade[];
  livePrice: number;
}

export const BINARY_INTERVALS = [
  { id: "5s", label: "5s", sec: 5, group: "Seconds" },
  { id: "10s", label: "10s", sec: 10, group: "Seconds" },
  { id: "15s", label: "15s", sec: 15, group: "Seconds" },
  { id: "30s", label: "30s", sec: 30, group: "Seconds" },
  { id: "1m", label: "1m", sec: 60, group: "Minutes" },
  { id: "2m", label: "2m", sec: 120, group: "Minutes" },
  { id: "3m", label: "3m", sec: 180, group: "Minutes" },
  { id: "5m", label: "5m", sec: 300, group: "Minutes" },
  { id: "10m", label: "10m", sec: 600, group: "Minutes" },
  { id: "15m", label: "15m", sec: 900, group: "Minutes" },
  { id: "30m", label: "30m", sec: 1800, group: "Minutes" },
  { id: "1h", label: "1h", sec: 3600, group: "Hours" },
  { id: "2h", label: "2h", sec: 7200, group: "Hours" },
  { id: "4h", label: "4h", sec: 14400, group: "Hours" },
] as const;

export const INTERVAL_GROUPS = ["Seconds", "Minutes", "Hours"] as const;


export type BinaryInterval = (typeof BINARY_INTERVALS)[number]["id"];

const HISTORY_BARS = 1400;
const INTERVAL_KEY = "binary_chart_interval";

const TOOL_KEY = "binary_chart_tools";
const DRAW_KEY = "binary_chart_drawings";

const COLORS = {
  up: "rgba(38, 209, 140, 1)",
  down: "rgba(243, 78, 100, 1)",
  grid: "rgba(255, 255, 255, 0.035)",
  text: "rgba(175, 168, 198, 1)",
  area: "rgba(155, 125, 255, 1)",
};

const C = {
  amber: "rgba(255, 196, 61, 1)",
  blue: "rgba(96, 165, 250, 1)",
  pink: "rgba(236, 130, 255, 1)",
  band: "rgba(160, 160, 200, 0.75)",
  violet: "rgba(155, 125, 255, 1)",
  teal: "rgba(45, 212, 191, 1)",
  green: "rgba(38, 209, 140, 1)",
  red: "rgba(243, 78, 100, 1)",
  orange: "rgba(251, 146, 60, 1)",
  sky: "rgba(56, 189, 248, 1)",
  lime: "rgba(163, 230, 53, 1)",
};

type LineSpec = { key: string; color: string; width?: number; style?: LineStyle };

interface IndicatorDef {
  id: string;
  label: string;
  hint: string;
  pane: "price" | "osc";
  lines: LineSpec[];
  compute: (c: Candle[]) => Record<string, LinePoint[]>;
  /** Extra guide levels drawn on the oscillator pane. */
  levels?: number[];
}

const INDICATORS: IndicatorDef[] = [
  {
    id: "ema",
    label: "EMA 9 / 21",
    hint: "Fast trend crossovers",
    pane: "price",
    lines: [
      { key: "ema9", color: C.amber },
      { key: "ema21", color: C.blue },
    ],
    compute: (c) => ({ ema9: ema(c, 9), ema21: ema(c, 21) }),
  },
  {
    id: "ema50",
    label: "EMA 50",
    hint: "Trend bias",
    pane: "price",
    lines: [{ key: "ema50", color: C.sky }],
    compute: (c) => ({ ema50: ema(c, 50) }),
  },
  {
    id: "sma",
    label: "SMA 50",
    hint: "Mid-term trend",
    pane: "price",
    lines: [{ key: "sma50", color: C.pink }],
    compute: (c) => ({ sma50: sma(c, 50) }),
  },
  {
    id: "sma200",
    label: "SMA 200",
    hint: "Long-term trend",
    pane: "price",
    lines: [{ key: "sma200", color: C.orange }],
    compute: (c) => ({ sma200: sma(c, 200) }),
  },
  {
    id: "wma",
    label: "WMA 20",
    hint: "Weighted average",
    pane: "price",
    lines: [{ key: "wma20", color: C.lime }],
    compute: (c) => ({ wma20: wma(c, 20) }),
  },
  {
    id: "hma",
    label: "HMA 21",
    hint: "Smooth fast trend",
    pane: "price",
    lines: [{ key: "hma21", color: C.teal }],
    compute: (c) => ({ hma21: hma(c, 21) }),
  },
  {
    id: "vwap",
    label: "VWAP",
    hint: "Session average price",
    pane: "price",
    lines: [{ key: "vwap", color: C.violet, style: LineStyle.Dotted }],
    compute: (c) => ({ vwap: vwap(c) }),
  },
  {
    id: "bb",
    label: "Bollinger Bands",
    hint: "Volatility range",
    pane: "price",
    lines: [
      { key: "bbU", color: C.band },
      { key: "bbM", color: C.band, style: LineStyle.Dotted },
      { key: "bbL", color: C.band },
    ],
    compute: (c) => {
      const b = bollinger(c, 20, 2);
      return { bbU: b.upper, bbM: b.middle, bbL: b.lower };
    },
  },
  {
    id: "keltner",
    label: "Keltner Channel",
    hint: "ATR based channel",
    pane: "price",
    lines: [
      { key: "kU", color: C.teal },
      { key: "kL", color: C.teal },
    ],
    compute: (c) => {
      const k = keltner(c);
      return { kU: k.upper, kL: k.lower };
    },
  },
  {
    id: "donchian",
    label: "Donchian Channel",
    hint: "Breakout levels",
    pane: "price",
    lines: [
      { key: "dU", color: C.sky },
      { key: "dL", color: C.sky },
    ],
    compute: (c) => {
      const d = donchian(c, 20);
      return { dU: d.upper, dL: d.lower };
    },
  },
  {
    id: "envelope",
    label: "Envelope 20",
    hint: "Percent bands",
    pane: "price",
    lines: [
      { key: "eU", color: C.pink, style: LineStyle.Dotted },
      { key: "eL", color: C.pink, style: LineStyle.Dotted },
    ],
    compute: (c) => {
      const e = envelope(c, 20, 0.6);
      return { eU: e.upper, eL: e.lower };
    },
  },
  {
    id: "psar",
    label: "Parabolic SAR",
    hint: "Reversal dots",
    pane: "price",
    lines: [{ key: "psar", color: C.amber, style: LineStyle.Dotted }],
    compute: (c) => ({ psar: psar(c) }),
  },
  {
    id: "supertrend",
    label: "SuperTrend",
    hint: "Trend follow stop",
    pane: "price",
    lines: [{ key: "st", color: C.green, width: 2 }],
    compute: (c) => ({ st: supertrend(c) }),
  },
  {
    id: "ichimoku",
    label: "Ichimoku",
    hint: "Tenkan / Kijun / Span",
    pane: "price",
    lines: [
      { key: "tenkan", color: C.blue },
      { key: "kijun", color: C.red },
      { key: "spanA", color: C.green, style: LineStyle.Dotted },
      { key: "spanB", color: C.orange, style: LineStyle.Dotted },
    ],
    compute: (c) => {
      const i = ichimoku(c);
      return { tenkan: i.tenkan, kijun: i.kijun, spanA: i.spanA, spanB: i.spanB };
    },
  },
  {
    id: "rsi",
    label: "RSI 14",
    hint: "Overbought / oversold",
    pane: "osc",
    lines: [{ key: "rsi", color: C.violet }],
    compute: (c) => ({ rsi: rsi(c, 14) }),
    levels: [30, 70],
  },
  {
    id: "macd",
    label: "MACD 12/26/9",
    hint: "Momentum crossovers",
    pane: "osc",
    lines: [
      { key: "macd", color: C.blue },
      { key: "signal", color: C.amber },
      { key: "hist", color: C.band, style: LineStyle.Dotted },
    ],
    compute: (c) => {
      const m = macd(c);
      return { macd: m.macd, signal: m.signal, hist: m.hist };
    },
    levels: [0],
  },
  {
    id: "stoch",
    label: "Stochastic 14",
    hint: "%K / %D turns",
    pane: "osc",
    lines: [
      { key: "k", color: C.sky },
      { key: "d", color: C.orange },
    ],
    compute: (c) => {
      const s = stochastic(c);
      return { k: s.k, d: s.d };
    },
    levels: [20, 80],
  },
  {
    id: "cci",
    label: "CCI 20",
    hint: "Extreme moves",
    pane: "osc",
    lines: [{ key: "cci", color: C.lime }],
    compute: (c) => ({ cci: cci(c, 20) }),
    levels: [-100, 100],
  },
  {
    id: "williams",
    label: "Williams %R",
    hint: "Reversal zones",
    pane: "osc",
    lines: [{ key: "wr", color: C.pink }],
    compute: (c) => ({ wr: williamsR(c, 14) }),
    levels: [-80, -20],
  },
  {
    id: "atr",
    label: "ATR 14",
    hint: "Volatility strength",
    pane: "osc",
    lines: [{ key: "atr", color: C.teal }],
    compute: (c) => ({ atr: atr(c, 14) }),
  },
  {
    id: "momentum",
    label: "Momentum 10",
    hint: "Rate of change %",
    pane: "osc",
    lines: [{ key: "mom", color: C.amber }],
    compute: (c) => ({ mom: momentum(c, 10) }),
    levels: [0],
  },
  {
    id: "adx",
    label: "ADX 14",
    hint: "Trend strength",
    pane: "osc",
    lines: [{ key: "adx", color: C.red }],
    compute: (c) => ({ adx: adx(c, 14) }),
    levels: [25],
  },
];

const DEFAULT_TOOLS: Record<string, boolean> = { ema: true };

type DrawMode = "none" | "trend" | "ray" | "hline" | "vline" | "rect" | "fib" | "arrow" | "brush";

const DRAW_TOOLS: Array<{ id: DrawMode; label: string; Icon: typeof Minus }> = [
  { id: "none", label: "Cursor", Icon: MousePointer2 },
  { id: "trend", label: "Trend line", Icon: TrendingUp },
  { id: "ray", label: "Ray", Icon: MoveUpRight },
  { id: "hline", label: "Horizontal", Icon: Minus },
  { id: "vline", label: "Vertical", Icon: PenLine },
  { id: "rect", label: "Rectangle", Icon: Square },
  { id: "fib", label: "Fibonacci", Icon: Ruler },
  { id: "arrow", label: "Arrow", Icon: MoveUpRight },
  { id: "brush", label: "Free draw", Icon: Pencil },
];

interface DrawPoint {
  x: number; // logical index on the time scale
  p: number; // price
}

interface Drawing {
  id: string;
  type: Exclude<DrawMode, "none">;
  points: DrawPoint[];
  color: string;
}

const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const DRAW_COLOR = "rgba(120, 200, 255, 0.95)";

const fmt = (n: number, sym?: string) => {
  const a = Math.abs(n);
  const ext = sym ? getExternalAsset(sym) : undefined;
  const d = ext ? ext.digits : a >= 1000 ? 2 : a >= 1 ? 4 : a >= 0.01 ? 6 : a >= 0.0001 ? 8 : 10;
  return n.toLocaleString("en-US", { minimumFractionDigits: Math.min(d, 2), maximumFractionDigits: d });
};

/** Lightweight Charts injects an attribution link — remove it for a clean, branded chart. */
const stripAttribution = (root: HTMLElement | null) => {
  if (!root) return;
  root.querySelectorAll('a[href*="tradingview"]').forEach((node) => node.remove());
};

const BinaryLiveChart = memo(({ symbol, anchors, trades, livePrice }: BinaryLiveChartProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | ISeriesApi<"Area"> | null>(null);
  const priceLinesRef = useRef<Map<string, IPriceLine>>(new Map());
  const lastCandleRef = useRef<CandlestickData<UTCTimestamp> | null>(null);
  const tradesRef = useRef<ChartTrade[]>(trades);
  const priceRef = useRef(livePrice);

  const candlesRef = useRef<Candle[]>([]);
  const indRef = useRef<Record<string, ISeriesApi<"Line">>>({});

  const [tools, setTools] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(TOOL_KEY);
      if (raw) return { ...(JSON.parse(raw) as Record<string, boolean>) };
    } catch { /* ignore */ }
    return DEFAULT_TOOLS;
  });
  const [toolsOpen, setToolsOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<"ind" | "draw">("ind");
  const [drawMode, setDrawMode] = useState<DrawMode>("none");
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [interval, setIntervalId] = useState<BinaryInterval>(() => {
    const saved = localStorage.getItem(INTERVAL_KEY) as BinaryInterval | null;
    return saved && BINARY_INTERVALS.some((i) => i.id === saved) ? saved : "1m";
  });
  const [chartType, setChartType] = useState<"candles" | "area">("candles");
  const [loading, setLoading] = useState(true);
  const [zoneOpen, setZoneOpen] = useState(false);
  const [intervalOpen, setIntervalOpen] = useState(false);

  const [clockMs, setClockMs] = useState(() => nowMs());
  const { zone, setZone } = useTradeZone();

  const drawingsRef = useRef<Drawing[]>(drawings);
  const draftRef = useRef<Drawing | null>(null);
  const drawModeRef = useRef<DrawMode>(drawMode);

  tradesRef.current = trades;
  priceRef.current = livePrice;
  drawingsRef.current = drawings;
  drawModeRef.current = drawMode;

  const bucketSec = BINARY_INTERVALS.find((i) => i.id === interval)?.sec ?? 60;
  const activeCount = Object.values(tools).filter(Boolean).length;

  useEffect(() => {
    try { localStorage.setItem(INTERVAL_KEY, interval); } catch { /* ignore */ }
  }, [interval]);

  // Ticking wall clock for the on-chart time badge
  useEffect(() => {
    const id = window.setInterval(() => setClockMs(nowMs()), 250);
    return () => window.clearInterval(id);
  }, []);

  // Time axis follows the trader's chosen timezone
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const shift = (t: number) => new Date((t + zoneOffsetMinutes(zone, t * 1000) * 60) * 1000);
    const two = (n: number) => String(n).padStart(2, "0");
    chart.applyOptions({
      timeScale: {
        tickMarkFormatter: (t: number) => {
          const d = shift(t);
          return bucketSec < 60
            ? `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}`
            : `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
        },
      },
      localization: {
        timeFormatter: (t: number) => {
          const d = shift(t);
          return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}`;
        },
      },
    } as never);
  }, [zone, bucketSec, chartType]);

  const applyIndicators = useCallback((candles: Candle[]) => {
    const m = indRef.current;
    if (!candles.length || !Object.keys(m).length) return;
    INDICATORS.forEach((def) => {
      if (!m[`${def.id}:${def.lines[0].key}`]) return;
      const data = def.compute(candles);
      def.lines.forEach((l) => {
        const sers = m[`${def.id}:${l.key}`];
        const pts = data[l.key] ?? [];
        if (sers) sers.setData(pts.map((d) => ({ time: d.time as UTCTimestamp, value: d.value })));
      });
    });
  }, []);

  // Persist drawings per symbol
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`${DRAW_KEY}_${symbol}`);
      setDrawings(raw ? (JSON.parse(raw) as Drawing[]) : []);
    } catch {
      setDrawings([]);
    }
  }, [symbol]);

  useEffect(() => {
    try { localStorage.setItem(`${DRAW_KEY}_${symbol}`, JSON.stringify(drawings)); } catch { /* ignore */ }
  }, [drawings, symbol]);

  // Create chart once
  useEffect(() => {
    if (!containerRef.current) return;
    const host = containerRef.current;
    const chart = createChart(host, {
      layout: {
        background: { type: ColorType.Solid, color: "rgba(0,0,0,0)" },
        textColor: COLORS.text,
        fontSize: 10,
      },
      grid: {
        vertLines: { color: COLORS.grid },
        horzLines: { color: COLORS.grid },
      },
      rightPriceScale: {
        borderVisible: false,
        scaleMargins: { top: 0.14, bottom: 0.14 },
      },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        secondsVisible: true,
        rightOffset: 22,
        barSpacing: 7,
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: "rgba(255,255,255,0.18)", labelBackgroundColor: "rgba(40,36,60,1)" },
        horzLine: { color: "rgba(255,255,255,0.18)", labelBackgroundColor: "rgba(40,36,60,1)" },
      },
      handleScale: { axisPressedMouseMove: { time: true, price: false } },
      localization: { locale: "en-US" },
      autoSize: true,
    });

    chartRef.current = chart;

    stripAttribution(host);
    const observer = new MutationObserver(() => stripAttribution(host));
    observer.observe(host, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      priceLinesRef.current.clear();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  // Series depends on the selected chart style
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const series =
      chartType === "candles"
        ? chart.addCandlestickSeries({
            upColor: COLORS.up,
            downColor: COLORS.down,
            borderUpColor: COLORS.up,
            borderDownColor: COLORS.down,
            wickUpColor: COLORS.up,
            wickDownColor: COLORS.down,
            priceLineVisible: true,
            priceLineStyle: LineStyle.Dashed,
            priceLineColor: "rgba(255,255,255,0.5)",
            lastValueVisible: true,
          })
        : chart.addAreaSeries({
            lineColor: COLORS.area,
            topColor: "rgba(155, 125, 255, 0.35)",
            bottomColor: "rgba(155, 125, 255, 0.02)",
            lineWidth: 2,
            priceLineVisible: true,
            priceLineStyle: LineStyle.Dashed,
            priceLineColor: "rgba(255,255,255,0.5)",
          });

    seriesRef.current = series;
    priceLinesRef.current.clear();
    setLoading(true);

    return () => {
      priceLinesRef.current.clear();
      try {
        chart.removeSeries(series);
      } catch {
        /* chart already disposed */
      }
      if (seriesRef.current === series) seriesRef.current = null;
    };
  }, [chartType]);

  useEffect(() => {
    try { localStorage.setItem(TOOL_KEY, JSON.stringify(tools)); } catch { /* ignore */ }
  }, [tools]);

  // Indicator overlays
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const made: Record<string, ISeriesApi<"Line">> = {};
    const oscActive = INDICATORS.filter((d) => d.pane === "osc" && tools[d.id]);

    INDICATORS.forEach((def) => {
      if (!tools[def.id]) return;
      def.lines.forEach((l) => {
        made[`${def.id}:${l.key}`] = chart.addLineSeries({
          color: l.color,
          lineWidth: l.width ?? 1,
          lineStyle: l.style ?? LineStyle.Solid,
          priceScaleId: def.pane === "osc" ? "osc" : "right",
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        } as never);
      });
    });

    if (oscActive.length) {
      chart.priceScale("osc").applyOptions({ scaleMargins: { top: 0.78, bottom: 0 } });
    }

    indRef.current = made;
    applyIndicators(candlesRef.current);

    return () => {
      Object.values(made).forEach((sers) => {
        try { chart.removeSeries(sers); } catch { /* disposed */ }
      });
      indRef.current = {};
    };
  }, [tools, chartType, symbol, bucketSec, applyIndicators]);

  // Build OTC candles + keep the live candle ticking
  useEffect(() => {
    const series = seriesRef.current;
    if (!series || !anchors.length) return;

    const isArea = chartType === "area";
    const toPoint = (c: { time: number; open: number; high: number; low: number; close: number }) =>
      isArea
        ? { time: c.time as UTCTimestamp, value: c.close }
        : {
            time: c.time as UTCTimestamp,
            open: c.open,
            high: c.high,
            low: c.low,
            close: c.close,
          };

    const raw = otcCandles(symbol, anchors, bucketSec, HISTORY_BARS, nowMs());
    candlesRef.current = raw;
    applyIndicators(raw);
    if (raw.length) {
      // Match the decimal precision to the asset: forex shows pips (5 decimals),
      // stocks and gold 2-3, and cheap coins keep their long tail.
      const ref = Math.abs(raw[raw.length - 1].close) || 1;
      const external = getExternalAsset(symbol);
      const precision = external
        ? external.digits
        : ref >= 1000 ? 2 : ref >= 100 ? 3 : ref >= 1 ? 4 : ref >= 0.01 ? 6 : ref >= 0.0001 ? 8 : 10;
      try {
        series.applyOptions({
          priceFormat: { type: "price", precision, minMove: Math.pow(10, -precision) },
        } as never);
      } catch { /* series disposed */ }
      (series as ISeriesApi<"Candlestick">).setData(raw.map(toPoint) as never);
      const last = raw[raw.length - 1];
      lastCandleRef.current = {
        time: last.time as UTCTimestamp,
        open: last.open,
        high: last.high,
        low: last.low,
        close: last.close,
      };
      chartRef.current?.timeScale().scrollToRealTime();
    }
    setLoading(false);

    const id = window.setInterval(() => {
      const s = seriesRef.current;
      if (!s) return;
      const latest = otcCandles(symbol, anchors, bucketSec, 2, nowMs());
      for (const c of latest) {
        const prev = lastCandleRef.current;
        if (prev && c.time < (prev.time as number)) continue;
        lastCandleRef.current = {
          time: c.time as UTCTimestamp,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        };
        (s as ISeriesApi<"Candlestick">).update(toPoint(c) as never);
        const arr = candlesRef.current;
        const li = arr.findIndex((x) => x.time === c.time);
        if (li >= 0) arr[li] = c;
        else arr.push(c);
      }
      if (candlesRef.current.length > HISTORY_BARS + 5) {
        candlesRef.current = candlesRef.current.slice(-HISTORY_BARS);
      }
      applyIndicators(candlesRef.current);
    }, TICK_MS);

    return () => window.clearInterval(id);
  }, [symbol, bucketSec, anchors, chartType, applyIndicators]);

  // Strike price lines for open positions
  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;
    const lines = priceLinesRef.current;
    const ids = new Set(trades.map((t) => t.id));

    lines.forEach((line, id) => {
      if (!ids.has(id)) {
        try { series.removePriceLine(line); } catch { /* noop */ }
        lines.delete(id);
      }
    });

    trades.forEach((t) => {
      if (lines.has(t.id)) return;
      const line = series.createPriceLine({
        price: Number(t.entry_price),
        color: t.direction === "HIGHER" ? COLORS.up : COLORS.down,
        lineWidth: 2,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: `${t.direction === "HIGHER" ? "▲" : "▼"} ${Number(t.amount).toFixed(0)}$`,
      });
      lines.set(t.id, line);
    });
  }, [trades, chartType]);

  // Overlay: expiry vertical lines + countdown badges, animated each frame
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const chart = chartRef.current;
      const series = seriesRef.current;
      const overlay = overlayRef.current;
      if (!chart || !series || !overlay) return;

      const now = nowMs();
      const width = overlay.clientWidth;
      const activeIds = new Set<string>();

      tradesRef.current.forEach((t) => {
        activeIds.add(t.id);
        let node = overlay.querySelector<HTMLDivElement>(`[data-trade="${t.id}"]`);
        if (!node) {
          node = document.createElement("div");
          node.dataset.trade = t.id;
          node.className = "absolute inset-y-0 pointer-events-none";
          node.innerHTML =
            '<div data-role="vline" class="absolute inset-y-0 w-px border-l border-dashed border-white/45"></div>' +
            '<div data-role="badge" class="absolute -translate-y-1/2 -translate-x-1/2 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums text-white shadow-lg"></div>';
          overlay.appendChild(node);
        }

        const expireTs = new Date(t.expire_at).getTime();
        const remaining = Math.max(0, expireTs - now);
        const rawX = chart.timeScale().timeToCoordinate(Math.floor(expireTs / 1000) as UTCTimestamp);
        let x: number;
        if (rawX === null) {
          const last = lastCandleRef.current;
          const lastX = last ? chart.timeScale().timeToCoordinate(last.time) : null;
          const barW = chart.timeScale().options().barSpacing || 7;
          x =
            lastX !== null && last
              ? (lastX as number) + ((expireTs / 1000 - (last.time as number)) / bucketSec) * barW
              : width - 40;
        } else {
          x = rawX as number;
        }
        const clampedX = Math.min(Math.max(x, 2), width - 2);
        const y = series.priceToCoordinate(Number(t.entry_price));

        const winning =
          t.direction === "HIGHER"
            ? priceRef.current > t.entry_price
            : priceRef.current < t.entry_price;

        const vline = node.querySelector<HTMLDivElement>('[data-role="vline"]')!;
        const badge = node.querySelector<HTMLDivElement>('[data-role="badge"]')!;
        vline.style.transform = `translateX(${clampedX}px)`;
        if (y !== null) {
          badge.style.left = `${Math.max(46, clampedX - 62)}px`;
          badge.style.top = `${y}px`;
          badge.style.display = "block";
          badge.style.backgroundColor = winning ? COLORS.up : COLORS.down;
          const secs = Math.ceil(remaining / 1000);
          badge.textContent = `${t.direction === "HIGHER" ? "▲" : "▼"} ${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
        } else {
          badge.style.display = "none";
        }
      });

      overlay.querySelectorAll<HTMLDivElement>("[data-trade]").forEach((node) => {
        if (!activeIds.has(node.dataset.trade!)) node.remove();
      });
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [bucketSec]);

  // Drawing layer: render every frame so shapes stay pinned while the chart scrolls
  useEffect(() => {
    let raf = 0;
    const render = () => {
      raf = requestAnimationFrame(render);
      const canvas = canvasRef.current;
      const chart = chartRef.current;
      const series = seriesRef.current;
      if (!canvas || !chart || !series) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const toXY = (pt: DrawPoint): [number, number] | null => {
        const x = chart.timeScale().logicalToCoordinate(pt.x as Logical);
        const y = series.priceToCoordinate(pt.p);
        if (x === null || y === null) return null;
        return [x as number, y as number];
      };

      const all = [...drawingsRef.current, ...(draftRef.current ? [draftRef.current] : [])];
      all.forEach((d) => {
        ctx.strokeStyle = d.color;
        ctx.fillStyle = d.color;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([]);
        const a = d.points[0] ? toXY(d.points[0]) : null;
        const b = d.points[1] ? toXY(d.points[1]) : null;
        if (!a) return;

        if (d.type === "hline") {
          ctx.beginPath();
          ctx.moveTo(0, a[1]);
          ctx.lineTo(w, a[1]);
          ctx.stroke();
          ctx.font = "10px sans-serif";
          ctx.fillText(fmt(d.points[0].p), 4, a[1] - 4);
          return;
        }
        if (d.type === "vline") {
          ctx.beginPath();
          ctx.moveTo(a[0], 0);
          ctx.lineTo(a[0], h);
          ctx.stroke();
          return;
        }
        if (d.type === "brush") {
          ctx.beginPath();
          d.points.forEach((p, i) => {
            const c = toXY(p);
            if (!c) return;
            if (i === 0) ctx.moveTo(c[0], c[1]);
            else ctx.lineTo(c[0], c[1]);
          });
          ctx.stroke();
          return;
        }
        if (!b) return;

        if (d.type === "trend" || d.type === "arrow" || d.type === "ray") {
          let ex = b[0];
          let ey = b[1];
          if (d.type === "ray") {
            const dx = b[0] - a[0];
            const dy = b[1] - a[1];
            const scale = dx === 0 ? 1 : (w - a[0]) / dx;
            if (scale > 0) {
              ex = a[0] + dx * scale;
              ey = a[1] + dy * scale;
            }
          }
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          if (d.type === "arrow") {
            const ang = Math.atan2(ey - a[1], ex - a[0]);
            const head = 9;
            ctx.beginPath();
            ctx.moveTo(ex, ey);
            ctx.lineTo(ex - head * Math.cos(ang - 0.4), ey - head * Math.sin(ang - 0.4));
            ctx.lineTo(ex - head * Math.cos(ang + 0.4), ey - head * Math.sin(ang + 0.4));
            ctx.closePath();
            ctx.fill();
          }
          return;
        }
        if (d.type === "rect") {
          ctx.globalAlpha = 0.12;
          ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
          ctx.globalAlpha = 1;
          ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
          return;
        }
        if (d.type === "fib") {
          const p0 = d.points[0].p;
          const p1 = d.points[1].p;
          const x0 = Math.min(a[0], b[0]);
          const x1 = Math.max(a[0], b[0]);
          ctx.font = "9px sans-serif";
          FIB_LEVELS.forEach((lv) => {
            const price = p0 + (p1 - p0) * lv;
            const y = series.priceToCoordinate(price);
            if (y === null) return;
            ctx.setLineDash(lv === 0 || lv === 1 ? [] : [4, 4]);
            ctx.beginPath();
            ctx.moveTo(x0, y as number);
            ctx.lineTo(x1, y as number);
            ctx.stroke();
            ctx.fillText(`${(lv * 100).toFixed(1)}%  ${fmt(price)}`, x0 + 3, (y as number) - 3);
          });
          ctx.setLineDash([]);
        }
      });
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Pointer interaction for drawing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || drawMode === "none") return;

    const toPoint = (ev: PointerEvent): DrawPoint | null => {
      const chart = chartRef.current;
      const series = seriesRef.current;
      if (!chart || !series) return null;
      const rect = canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      const logical = chart.timeScale().coordinateToLogical(x);
      const price = series.coordinateToPrice(y);
      if (logical === null || price === null) return null;
      return { x: logical as number, p: price as number };
    };

    const down = (ev: PointerEvent) => {
      const pt = toPoint(ev);
      if (!pt) return;
      canvas.setPointerCapture(ev.pointerId);
      draftRef.current = {
        id: `d${Date.now()}`,
        type: drawMode as Exclude<DrawMode, "none">,
        points: drawMode === "brush" ? [pt] : [pt, pt],
        color: DRAW_COLOR,
      };
      if (drawMode === "hline" || drawMode === "vline") {
        draftRef.current.points = [pt];
      }
    };

    const move = (ev: PointerEvent) => {
      const draft = draftRef.current;
      if (!draft) return;
      const pt = toPoint(ev);
      if (!pt) return;
      if (draft.type === "brush") draft.points.push(pt);
      else if (draft.type === "hline" || draft.type === "vline") draft.points = [pt];
      else draft.points[1] = pt;
    };

    const up = () => {
      const draft = draftRef.current;
      draftRef.current = null;
      if (!draft) return;
      if (draft.type === "brush" && draft.points.length < 2) return;
      setDrawings((prev) => [...prev, draft]);
      if (draft.type !== "brush") setDrawMode("none");
    };

    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
    };
  }, [drawMode]);

  const toggleTool = (id: string) => setTools((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-1.5">
        <div className="truncate text-[10px] font-semibold tracking-wide text-muted-foreground">
          {getExternalAsset(symbol)?.pair ?? `${symbol}/USDT`} (OTC) · {livePrice > 0 ? fmt(livePrice, symbol) : "—"}
        </div>
        <div className="relative flex items-center gap-1">
          <button
            onClick={() => setToolsOpen((o) => !o)}
            aria-label="Chart analysis tools"
            className={`press-tap rounded p-1 transition-colors ${
              toolsOpen || activeCount > 0 ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
          {toolsOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setToolsOpen(false)} />
              <div className="soft-pop absolute right-0 top-7 z-30 w-60 rounded-xl border border-border bg-card p-2 shadow-2xl">
                <div className="mb-2 flex rounded-lg bg-muted/50 p-0.5">
                  {([
                    { id: "ind", label: "Indicators" },
                    { id: "draw", label: "Drawing" },
                  ] as const).map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setPanelTab(t.id)}
                      className={`press-tap flex-1 rounded-md py-1 text-[10px] font-semibold transition-colors ${
                        panelTab === t.id ? "bg-primary/20 text-primary" : "text-muted-foreground"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {panelTab === "ind" ? (
                  <div className="max-h-72 space-y-1 overflow-y-auto pr-0.5">
                    {(["price", "osc"] as const).map((pane) => (
                      <div key={pane}>
                        <div className="px-1 py-1 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {pane === "price" ? "Overlays" : "Oscillators"}
                        </div>
                        {INDICATORS.filter((d) => d.pane === pane).map((t) => (
                          <button
                            key={t.id}
                            onClick={() => toggleTool(t.id)}
                            className="press-tap flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted/60"
                          >
                            <span>
                              <span className="block text-[11px] font-medium text-foreground">{t.label}</span>
                              <span className="block text-[9px] text-muted-foreground">{t.hint}</span>
                            </span>
                            <span
                              className={`h-3.5 w-6 shrink-0 rounded-full transition-colors ${
                                tools[t.id] ? "bg-primary" : "bg-muted"
                              }`}
                            >
                              <span
                                className={`block h-3 w-3 translate-y-[1px] rounded-full bg-background transition-transform ${
                                  tools[t.id] ? "translate-x-[13px]" : "translate-x-[2px]"
                                }`}
                              />
                            </span>
                          </button>
                        ))}
                      </div>
                    ))}
                    {activeCount > 0 && (
                      <button
                        onClick={() => setTools({})}
                        className="press-tap mt-1 flex w-full items-center justify-center gap-1 rounded-lg bg-muted/50 py-1.5 text-[10px] font-semibold text-muted-foreground"
                      >
                        <Eraser className="h-3 w-3" /> Clear all indicators
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-1">
                      {DRAW_TOOLS.map(({ id, label, Icon }) => (
                        <button
                          key={id}
                          onClick={() => {
                            setDrawMode(id);
                            setToolsOpen(false);
                          }}
                          className={`press-tap flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-[9px] font-medium transition-colors ${
                            drawMode === id ? "bg-primary/20 text-primary" : "bg-muted/40 text-muted-foreground"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => setDrawings((p) => p.slice(0, -1))}
                        className="press-tap flex flex-1 items-center justify-center gap-1 rounded-lg bg-muted/50 py-1.5 text-[10px] font-semibold text-muted-foreground"
                      >
                        <Undo2 className="h-3 w-3" /> Undo
                      </button>
                      <button
                        onClick={() => setDrawings([])}
                        className="press-tap flex flex-1 items-center justify-center gap-1 rounded-lg bg-muted/50 py-1.5 text-[10px] font-semibold text-muted-foreground"
                      >
                        <Trash2 className="h-3 w-3" /> Clear
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
          <button
            onClick={() => setZoneOpen((o) => !o)}
            aria-label="Timezone settings"
            className={`press-tap rounded p-1 transition-colors ${
              zoneOpen ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Globe2 className="h-3.5 w-3.5" />
          </button>
          {zoneOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setZoneOpen(false)} />
              <div className="soft-pop absolute right-0 top-7 z-30 w-56 rounded-xl border border-border bg-card p-2 shadow-2xl">
                <div className="px-1 pb-1 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Timezone
                </div>
                <div className="max-h-64 space-y-0.5 overflow-y-auto pr-0.5">
                  {TRADE_ZONES.map((z) => (
                    <button
                      key={z.id}
                      onClick={() => {
                        setZone(z.id);
                        setZoneOpen(false);
                      }}
                      className={`press-tap flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted/60 ${
                        zone === z.id ? "bg-primary/10" : ""
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[11px] font-medium text-foreground">{z.city}</span>
                        <span className="block text-[9px] text-muted-foreground">
                          {z.id === "auto" ? zoneLabel("auto") : z.label} ·{" "}
                          {formatZoneTime(clockMs, z.id, false)}
                        </span>
                      </span>
                      {zone === z.id && <Check className="h-3 w-3 shrink-0 text-primary" />}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          <button
            onClick={() => setChartType((t) => (t === "candles" ? "area" : "candles"))}
            aria-label="Toggle chart style"
            className="rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            {chartType === "candles" ? <BarChart3 className="h-3.5 w-3.5" /> : <LineChart className="h-3.5 w-3.5" />}
          </button>
          {/* Timeframe: one compact control instead of a cramped row of chips */}
          <button
            onClick={() => setIntervalOpen((o) => !o)}
            aria-label="Chart timeframe"
            className={`press-tap flex shrink-0 items-center gap-1 rounded-md border border-border/60 px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
              intervalOpen ? "bg-primary/20 text-primary" : "text-foreground"
            }`}
          >
            {BINARY_INTERVALS.find((i) => i.id === interval)?.label ?? "1m"}
            <ChevronDown className="h-3 w-3 opacity-70" />
          </button>
          {intervalOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setIntervalOpen(false)} />
              <div className="soft-pop absolute right-0 top-7 z-30 w-44 rounded-xl border border-border bg-card p-2 shadow-2xl">
                {INTERVAL_GROUPS.map((g) => (
                  <div key={g} className="mb-1 last:mb-0">
                    <div className="px-1 pb-1 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {g}
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {BINARY_INTERVALS.filter((i) => i.group === g).map((i) => (
                        <button
                          key={i.id}
                          onClick={() => {
                            setIntervalId(i.id);
                            setIntervalOpen(false);
                          }}
                          className={`press-tap rounded-lg py-1.5 text-[10px] font-semibold tabular-nums transition-colors ${
                            interval === i.id
                              ? "bg-primary/20 text-primary"
                              : "bg-muted/40 text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {i.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

        </div>
      </div>

      <div className="binary-chart relative min-h-0 flex-1 w-full">
        <div ref={containerRef} className="absolute inset-0" />
        <div ref={overlayRef} style={{ zIndex: 5 }} className="pointer-events-none absolute inset-0 overflow-hidden" />
        <canvas
          ref={canvasRef}
          style={{ zIndex: 4 }}
          className={`absolute inset-0 h-full w-full ${
            drawMode === "none" ? "pointer-events-none" : "pointer-events-auto touch-none cursor-crosshair"
          }`}
        />
        {drawMode !== "none" && (
          <div className="soft-pop absolute left-2 top-2 flex items-center gap-2 rounded-full border border-border bg-card/90 px-2 py-1 text-[10px] font-semibold text-foreground shadow-lg backdrop-blur">
            {DRAW_TOOLS.find((t) => t.id === drawMode)?.label}
            <button
              onClick={() => setDrawMode("none")}
              className="press-tap rounded-full bg-muted px-1.5 text-[9px] text-muted-foreground"
            >
              Done
            </button>
          </div>
        )}
        {/* Live clock + current candle countdown */}
        <div className="pointer-events-none absolute bottom-2 left-2 z-10 flex items-center gap-1.5 rounded-lg border border-border/60 bg-background/70 px-2 py-1 backdrop-blur-sm">
          <Clock3 className="h-3 w-3 text-primary" />
          <div className="leading-tight">
            <div className="font-trade-display text-[11px] font-semibold tabular-nums text-foreground">
              {formatZoneTime(clockMs, zone)}
            </div>
            <div className="text-[8px] uppercase tracking-wide text-muted-foreground">
              {zoneLabel(zone)}
            </div>
          </div>
          <div className="ml-1 rounded-md bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-primary">
            {formatCountdown(secondsToCandleClose(clockMs, bucketSec))}
          </div>
        </div>
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/40">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        )}
      </div>
    </div>
  );
});

BinaryLiveChart.displayName = "BinaryLiveChart";

export default BinaryLiveChart;
