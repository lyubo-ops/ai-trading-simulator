/*!
 * TradingView Lightweight Charts™
 * Copyright (с) 2025 TradingView, Inc. https://www.tradingview.com/
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AreaSeries,
  ColorType,
  CrosshairMode,
  LineSeries,
  LineStyle,
  TickMarkType,
  createChart,
  type MouseEventParams,
  type Time,
} from "lightweight-charts";
import type { EquityPoint } from "./types";

interface EquityChartProps {
  points: readonly EquityPoint[];
  initialCapital: number;
}

type ChartMode = "equity" | "drawdown";

const axisNumber = new Intl.NumberFormat("bg-BG", { maximumFractionDigits: 2 });
const usd = new Intl.NumberFormat("bg-BG", { style: "currency", currency: "USD", currencyDisplay: "code" });
const dateLabel = new Intl.DateTimeFormat("bg-BG", { dateStyle: "medium", timeZone: "UTC" });
const monthTick = new Intl.DateTimeFormat("bg-BG", { month: "short", timeZone: "UTC" });
const dayTick = new Intl.DateTimeFormat("bg-BG", { day: "numeric", month: "short", timeZone: "UTC" });

function chartDate(time: Time) {
  if (typeof time === "string") return time;
  if (typeof time === "number") return new Date(time * 1000).toISOString().slice(0, 10);

  const month = String(time.month).padStart(2, "0");
  const day = String(time.day).padStart(2, "0");
  return [time.year, month, day].join("-");
}

function prepareCurve(points: readonly EquityPoint[], initialCapital: number) {
  // Lightweight Charts requires unique, ascending time values.
  const byDate = new Map(points.map((point) => [point.date, point]));
  const sorted = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  let aiPeak = initialCapital;
  let holdPeak = initialCapital;

  return sorted.map((point) => {
    aiPeak = Math.max(aiPeak, point.ai_equity_close);
    holdPeak = Math.max(holdPeak, point.bnh_equity_close);
    return {
      ...point,
      // Use closing values for both curves, as the portfolio summary does.
      aiClosingDrawdown: aiPeak > 0 ? (aiPeak - point.ai_equity_close) / aiPeak * 100 : 0,
      benchmarkDrawdown: holdPeak > 0 ? (holdPeak - point.bnh_equity_close) / holdPeak * 100 : 0,
    };
  });
}

export function EquityChart({ points, initialCapital }: EquityChartProps) {
  const headingId = useId();
  const hostRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<ChartMode>("equity");
  const [activeDate, setActiveDate] = useState<string | null>(null);
  const curve = useMemo(() => prepareCurve(points, initialCapital), [points, initialCapital]);
  const isDrawdown = mode === "drawdown";
  const title = isDrawdown ? "Спад от върха" : "Стойност на портфейла";
  const shownPoint = curve.find((point) => point.date === activeDate) ?? curve.at(-1);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || curve.length === 0) return;

    const chart = createChart(host, {
      autoSize: true,
      layout: { attributionLogo: true, fontSize: 12, fontFamily: getComputedStyle(host).fontFamily },
      crosshair: { mode: CrosshairMode.Normal, horzLine: { visible: false, labelVisible: false } },
      grid: { vertLines: { visible: false } },
      rightPriceScale: {
        invertScale: isDrawdown,
        scaleMargins: { top: 0.12, bottom: 0.12 },
      },
      timeScale: {
        rightOffset: 1,
        tickMarkFormatter: (time: Time, type: TickMarkType) => {
          if (type === TickMarkType.Month) return monthTick.format(new Date(chartDate(time)));
          if (type === TickMarkType.DayOfMonth) return dayTick.format(new Date(chartDate(time)));
          return null;
        },
      },
      handleScroll: { mouseWheel: false, vertTouchDrag: false },
      handleScale: { mouseWheel: false },
      localization: {
        locale: "bg-BG",
        dateFormat: "dd.MM.yyyy",
        priceFormatter: (value: number) => axisNumber.format(value) + (isDrawdown ? "%" : ""),
      },
    });

    const seriesOptions = {
      lineWidth: 2 as const,
      lastValueVisible: false,
      priceLineVisible: false,
      pointMarkersVisible: curve.length === 1,
    };
    const hold = chart.addSeries(LineSeries, {
      ...seriesOptions,
      lineStyle: LineStyle.Dashed,
    });
    const ai = chart.addSeries(AreaSeries, {
      ...seriesOptions,
      invertFilledArea: isDrawdown,
    });

    function applyTheme() {
      if (!host) return;
      const style = getComputedStyle(host);
      const color = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
      const background = color("--surface", "#ffffff");
      const muted = color("--text-muted", "#4d6472");
      const border = color("--border", "#d7e1e5");
      const fill = color("--chart-fill", "rgba(0, 121, 108, 0.15)");

      chart.applyOptions({
        layout: { background: { type: ColorType.Solid, color: background }, textColor: muted },
        grid: { horzLines: { color: color("--chart-grid", "#e6edf0") } },
        crosshair: { vertLine: { color: muted, style: LineStyle.Dashed } },
        rightPriceScale: { borderColor: border },
        timeScale: { borderColor: border },
      });
      ai.applyOptions({
        lineColor: color("--chart-ai", "#00796c"),
        topColor: isDrawdown ? "transparent" : fill,
        bottomColor: isDrawdown ? fill : "transparent",
      });
      hold.applyOptions({ color: color("--chart-hold", "#675bb6") });
    }

    applyTheme();
    ai.setData(curve.map((point) => ({
      time: point.date,
      value: isDrawdown ? point.aiClosingDrawdown : point.ai_equity_close,
    })));
    hold.setData(curve.map((point) => ({
      time: point.date,
      value: isDrawdown ? point.benchmarkDrawdown : point.bnh_equity_close,
    })));
    const padding = Math.max(2, Math.ceil(curve.length / 32));
    chart.timeScale().setVisibleLogicalRange({ from: -padding, to: curve.length - 1 + padding });

    function updateCrosshair(event: MouseEventParams<Time>) {
      setActiveDate(event.point && event.time !== undefined ? chartDate(event.time) : null);
    }

    const theme = window.matchMedia("(prefers-color-scheme: dark)");
    theme.addEventListener("change", applyTheme);
    chart.subscribeCrosshairMove(updateCrosshair);

    return () => {
      theme.removeEventListener("change", applyTheme);
      chart.unsubscribeCrosshairMove(updateCrosshair);
      chart.remove();
    };
  }, [curve, isDrawdown]);

  const formatValue = (value: number) => isDrawdown ? axisNumber.format(value) + "%" : usd.format(value);

  return (
    <section className="panel chart-panel" aria-labelledby={headingId}>
      <div className="panel-heading">
        <div>
          <h2 id={headingId}>{title}</h2>
          <p>{isDrawdown ? "Дневни затваряния · %" : "Тестов период · USD"}</p>
        </div>
        <div className="chart-toggle" role="group" aria-label="Показател на графиката">
          <button type="button" aria-pressed={!isDrawdown} onClick={() => setMode("equity")}>Капитал</button>
          <button type="button" aria-pressed={isDrawdown} onClick={() => setMode("drawdown")}>Спад</button>
        </div>
      </div>
      {shownPoint ? (
        <>
          <div className="chart-legend" aria-label="Стойности от графиката">
            <span>
              <span className="chart-swatch ai" aria-hidden="true" />
              AI стратегия <strong>{formatValue(isDrawdown ? shownPoint.aiClosingDrawdown : shownPoint.ai_equity_close)}</strong>
            </span>
            <span>
              <span className="chart-swatch hold" aria-hidden="true" />
              Купи и дръж <strong>{formatValue(isDrawdown ? shownPoint.benchmarkDrawdown : shownPoint.bnh_equity_close)}</strong>
            </span>
            <time className="chart-legend-date" dateTime={shownPoint.date}>{dateLabel.format(new Date(shownPoint.date))}</time>
          </div>
          <div className="chart-host" ref={hostRef} role="group" aria-label={title + " по дати"} />
        </>
      ) : (
        <p className="chart-empty">Няма отчетени стойности за този период.</p>
      )}
    </section>
  );
}
