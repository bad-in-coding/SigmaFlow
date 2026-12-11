"use client";

import { useEffect, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  LineSeries,
  createChart,
  createSeriesMarkers,
  type UTCTimestamp,
} from "lightweight-charts";

type Payload = {
  symbol: string;
  timeframe: string;
  candles: Array<{ time: number; open: number; high: number; low: number; close: number }>;
  series: Array<{ title: string; points: Array<{ time: number; value: number }> }>;
  markers: Array<{ time: number; position: "aboveBar" | "belowBar"; shape: "arrowUp" | "arrowDown"; text: string; price: number }>;
};

const titles = new Set(["SigmaFlow", "Stop", "Target"]);
const markerText = new Set(["Long", "Short"]);
const lineColor: Record<string, string> = {
  SigmaFlow: "#e7e6df",
  Stop: "#c97b6a",
  Target: "#9cba8a",
};

export function ChartPanel({
  symbol,
  timeframe,
  preset,
}: {
  symbol: string;
  timeframe: string;
  preset: string;
}) {
  const node = useRef<HTMLDivElement>(null);
  const [payload, setPayload] = useState<Payload | null>(null);
  const [message, setMessage] = useState("Loading the series from the server.");

  useEffect(() => {
    const controller = new AbortController();
    setPayload(null);
    setMessage("Loading the series from the server.");
    const params = new URLSearchParams({ symbol, timeframe, preset });
    fetch(`/api/series?${params}`, { signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as { error?: string } | Payload | null;
        if (!response.ok) {
          setMessage(response.status === 403 ? "This membership cannot load the series." : "The series is unavailable.");
          return;
        }
        if (!body || !("candles" in body)) {
          setMessage("The series is unavailable.");
          return;
        }
        setPayload(body);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setMessage("The series is unavailable.");
      });
    return () => controller.abort();
  }, [symbol, timeframe, preset]);

  useEffect(() => {
    if (!node.current || !payload) return;
    const chart = createChart(node.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#0d0f0d" },
        textColor: "#c5cdc6",
        fontFamily: "IBM Plex Sans, sans-serif",
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: "#1c2420" },
        horzLines: { color: "#1c2420" },
      },
      rightPriceScale: { borderColor: "#2c332e" },
      timeScale: { borderColor: "#2c332e", timeVisible: true, secondsVisible: false },
      crosshair: {
        vertLine: { color: "#3d4840" },
        horzLine: { color: "#3d4840" },
      },
    });

    const candles = chart.addSeries(CandlestickSeries, {
      upColor: "#9cba8a",
      downColor: "#c97b6a",
      borderVisible: false,
      wickUpColor: "#9cba8a",
      wickDownColor: "#c97b6a",
    });
    candles.setData(
      payload.candles.map((bar) => ({
        time: bar.time as UTCTimestamp,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
      })),
    );

    for (const series of payload.series) {
      if (!titles.has(series.title)) continue;
      const line = chart.addSeries(LineSeries, {
        color: lineColor[series.title] ?? "#e7e6df",
        lineWidth: series.title === "SigmaFlow" ? 2 : 1,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      line.setData(series.points.map((point) => ({ time: point.time as UTCTimestamp, value: point.value })));
    }

    createSeriesMarkers(
      candles,
      payload.markers
        .filter((marker) => markerText.has(marker.text))
        .map((marker) => ({
          time: marker.time as UTCTimestamp,
          position: marker.position,
          shape: marker.shape,
          text: marker.text,
          color: marker.shape === "arrowUp" ? "#9cba8a" : "#c97b6a",
        })),
    );
    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [payload]);

  if (!payload || payload.candles.length === 0) {
    return (
      <div className="chart-frame lock">
        <p>{payload && payload.candles.length === 0 ? "No closed bars are stored for this symbol yet." : message}</p>
      </div>
    );
  }

  return (
    <>
      <div className="chart-frame">
        <div ref={node} className="chart-canvas" />
      </div>
      {payload.series.length > 0 || payload.markers.length > 0 ? (
      <ul className="legend">
        {payload.series.filter((series) => titles.has(series.title)).map((series) => {
          const last = series.points[series.points.length - 1];
          return (
            <li key={series.title}>
              <strong>{series.title}</strong> {last ? last.value.toFixed(2) : "—"}
            </li>
          );
        })}
        {payload.markers.filter((marker) => markerText.has(marker.text)).map((marker) => (
          <li key={`${marker.time}-${marker.text}`}>
            <strong>{marker.text}</strong> {marker.price.toFixed(2)}
          </li>
        ))}
      </ul>
      ) : null}
    </>
  );
}
