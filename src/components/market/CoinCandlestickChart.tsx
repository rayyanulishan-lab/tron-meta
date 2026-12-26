import { useEffect, useMemo, useRef } from "react";
import {
  ColorType,
  CrosshairMode,
  createChart,
  type CandlestickData,
  type HistogramData,
  type IChartApi,
  type ISeriesApi,
  type LineData,
  type UTCTimestamp,
} from "lightweight-charts";
import { Loader2 } from "lucide-react";
import { CHART_TIMEFRAMES, type ChartTimeframe, type CoinChartData } from "@/hooks/useCoinGecko";

interface CoinCandlestickChartProps {
  chartData: CoinChartData;
  loading: boolean;
  timeframe: ChartTimeframe;
  onTimeframeChange: (timeframe: ChartTimeframe) => void;
  compact?: boolean;
}

/**
 * Resolve a CSS custom property (e.g. "--muted-foreground") that stores HSL
 * channel values (e.g. "0 0% 65%") into a proper rgba() string that
 * lightweight-charts can parse.
 */
const resolveColor = (token: string, fallback: string) => {
  if (typeof window === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  if (!raw) return fallback;

  // Parse HSL channels: "348 100% 50%" or "0, 0%, 65%"
  const parts = raw.replace(/%/g, "").split(/[\s,]+/).map(Number);
  if (parts.length < 3 || parts.some((p) => !Number.isFinite(p))) return fallback;

  const [h, s, l] = parts;
  // Convert HSL → RGB
  const sNorm = s / 100;
  const lNorm = l / 100;
  const a2 = sNorm * Math.min(lNorm, 1 - lNorm);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return lNorm - a2 * Math.max(Math.min(k - 3, 9 - k, 1), -1);
  };
  const r = Math.round(f(0) * 255);
  const g = Math.round(f(8) * 255);
  const b = Math.round(f(4) * 255);
  return `rgba(${r}, ${g}, ${b}, 1)`;
};

const withAlpha = (color: string, alpha: number, fallback: string) => {
  const match = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (!match) return fallback;
  return `rgba(${match[1]}, ${match[2]}, ${match[3]}, ${alpha})`;
};

const CoinCandlestickChart = ({ chartData, loading, timeframe, onTimeframeChange, compact = false }: CoinCandlestickChartProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const ma7SeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const ma14SeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const ma28SeriesRef = useRef<ISeriesApi<"Line"> | null>(null);

  const colors = useMemo(
    () => ({
      text: resolveColor("--muted-foreground", "rgb(166, 166, 166)"),
      border: resolveColor("--border", "rgb(66, 36, 42)"),
      up: resolveColor("--success", "rgb(34, 195, 94)"),
      down: resolveColor("--destructive", "rgb(239, 68, 68)"),
      accent: resolveColor("--primary", "rgb(255, 0, 51)"),
      ma7: resolveColor("--binance", "rgb(255, 213, 0)"),
      ma14: resolveColor("--secondary", "rgb(179, 179, 179)"),
      ma28: resolveColor("--accent", "rgb(235, 71, 103)"),
    }),
    []
  );

  const movingAverages = useMemo(() => {
    const buildMa = (period: number) => {
      let rollingSum = 0;

      return chartData.candles.map((candle, index, candles) => {
        rollingSum += candle.close;
        if (index >= period) rollingSum -= candles[index - period].close;

        return {
          time: candle.time as UTCTimestamp,
          value: index >= period - 1 ? rollingSum / period : NaN,
        };
      }).filter((point) => Number.isFinite(point.value)) as LineData<UTCTimestamp>[];
    };

    return {
      ma7: buildMa(7),
      ma14: buildMa(14),
      ma28: buildMa(28),
    };
  }, [chartData.candles]);

  const latestMa = useMemo(() => ({
    ma7: movingAverages.ma7.at(-1)?.value,
    ma14: movingAverages.ma14.at(-1)?.value,
    ma28: movingAverages.ma28.at(-1)?.value,
  }), [movingAverages]);

  useEffect(() => {
    if (!containerRef.current || chartRef.current) return;

    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height: containerRef.current.clientHeight || 420,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: colors.text,
      },
      grid: {
        vertLines: { color: withAlpha(colors.accent, 0.08, "rgba(255, 0, 51, 0.08)") },
        horzLines: { color: withAlpha(colors.accent, 0.08, "rgba(255, 0, 51, 0.08)") },
      },
      rightPriceScale: {
        borderColor: withAlpha(colors.border, 0.6, "rgba(66, 36, 42, 0.6)"),
        scaleMargins: { top: 0.08, bottom: 0.28 },
      },
      timeScale: {
        borderColor: withAlpha(colors.border, 0.6, "rgba(66, 36, 42, 0.6)"),
        timeVisible: true,
        secondsVisible: false,
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: withAlpha(colors.accent, 0.4, "rgba(255, 0, 51, 0.4)") },
        horzLine: { color: withAlpha(colors.accent, 0.4, "rgba(255, 0, 51, 0.4)") },
      },
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: colors.up,
      downColor: colors.down,
      borderVisible: false,
      wickUpColor: colors.up,
      wickDownColor: colors.down,
    });

    const volumeSeries = chart.addHistogramSeries({
      priceFormat: { type: "volume" },
      priceScaleId: "volume",
    });

    const ma7Series = chart.addLineSeries({
      color: colors.ma7,
      lineWidth: 2,
      crosshairMarkerVisible: false,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const ma14Series = chart.addLineSeries({
      color: colors.ma14,
      lineWidth: 2,
      crosshairMarkerVisible: false,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const ma28Series = chart.addLineSeries({
      color: colors.ma28,
      lineWidth: 2,
      crosshairMarkerVisible: false,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    chart.priceScale("volume").applyOptions({
      scaleMargins: { top: 0.78, bottom: 0 },
      borderVisible: false,
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;
    ma7SeriesRef.current = ma7Series;
    ma14SeriesRef.current = ma14Series;
    ma28SeriesRef.current = ma28Series;

    const resizeObserver = new ResizeObserver(() => {
      if (!containerRef.current) return;
      chart.applyOptions({
        width: containerRef.current.clientWidth,
        height: containerRef.current.clientHeight || 420,
      });
      chart.timeScale().fitContent();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
      ma7SeriesRef.current = null;
      ma14SeriesRef.current = null;
      ma28SeriesRef.current = null;
    };
  }, [colors]);

  useEffect(() => {
    if (!candleSeriesRef.current || !volumeSeriesRef.current || !ma7SeriesRef.current || !ma14SeriesRef.current || !ma28SeriesRef.current) return;

    candleSeriesRef.current.setData(chartData.candles as CandlestickData<UTCTimestamp>[]);
    volumeSeriesRef.current.setData(chartData.volumes as HistogramData<UTCTimestamp>[]);
    ma7SeriesRef.current.setData(movingAverages.ma7);
    ma14SeriesRef.current.setData(movingAverages.ma14);
    ma28SeriesRef.current.setData(movingAverages.ma28);
    chartRef.current?.timeScale().fitContent();
  }, [chartData, movingAverages]);

  const formatLegendValue = (value?: number) => (typeof value === "number" ? value.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "--");

  return (
    <div className={compact ? "space-y-2" : "space-y-4"}>
      <div className="flex flex-nowrap items-center gap-1 overflow-x-auto">
        {CHART_TIMEFRAMES.map((item) => (
          <button
            key={item}
            onClick={() => onTimeframeChange(item)}
            className={timeframe === item ? "market-chart-timeframe-active" : "market-chart-timeframe"}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-medium">
        <span className="market-ma-7">MA7: {formatLegendValue(latestMa.ma7)}</span>
        <span className="market-ma-14">MA14: {formatLegendValue(latestMa.ma14)}</span>
        <span className="market-ma-28">MA28: {formatLegendValue(latestMa.ma28)}</span>
      </div>

      <div className={`relative overflow-hidden bg-background/40 ${compact ? "border-y border-border/50" : "rounded-lg border border-border/60"}`}>
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/65 backdrop-blur-sm">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}

        {!loading && chartData.candles.length === 0 && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/80 text-sm text-muted-foreground">
            Waiting for market candles...
          </div>
        )}

        <div ref={containerRef} className={compact ? "h-[340px] w-full sm:h-[430px] lg:h-[500px]" : "h-[320px] w-full sm:h-[420px] lg:h-[500px]"} />
      </div>
    </div>
  );
};

export default CoinCandlestickChart;