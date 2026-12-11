import { asRecord, asString } from "@/domain/values";

const rootKeys = new Set(["symbol", "timeframe", "candles", "series", "markers"]);
const candleKeys = new Set(["time", "open", "high", "low", "close"]);
const seriesKeys = new Set(["title", "points"]);
const pointKeys = new Set(["time", "value"]);
const markerKeys = new Set(["time", "position", "shape", "text", "price"]);
const titles = new Set(["SigmaFlow", "Stop", "Target"]);
const markerText = new Set(["Long", "Short"]);
const positions = new Set(["aboveBar", "belowBar"]);
const shapes = new Set(["arrowUp", "arrowDown"]);

export type SeriesPayload = {
  symbol: string;
  timeframe: string;
  candles: Array<{ time: number; open: number; high: number; low: number; close: number }>;
  series: Array<{ title: "SigmaFlow" | "Stop" | "Target"; points: Array<{ time: number; value: number }> }>;
  markers: Array<{
    time: number;
    position: "aboveBar" | "belowBar";
    shape: "arrowUp" | "arrowDown";
    text: "Long" | "Short";
    price: number;
  }>;
};

export function toPublicSeries(input: unknown): SeriesPayload {
  const record = asRecord(input);
  if (!record) throw new Error("rejected_series");
  exactKeys(record, rootKeys);
  const symbol = asString(record.symbol);
  const timeframe = asString(record.timeframe);
  if (!symbol || !timeframe || symbol.length > 32 || timeframe.length > 8) throw new Error("rejected_series");
  if (!Array.isArray(record.candles) || !Array.isArray(record.series) || !Array.isArray(record.markers)) {
    throw new Error("rejected_series");
  }
  return {
    symbol,
    timeframe,
    candles: record.candles.map(candleFrom),
    series: record.series.map(seriesFrom),
    markers: record.markers.map(markerFrom),
  };
}

function candleFrom(value: unknown): SeriesPayload["candles"][number] {
  const record = asRecord(value);
  if (!record) throw new Error("rejected_series");
  exactKeys(record, candleKeys);
  return {
    time: finite(record.time),
    open: finite(record.open),
    high: finite(record.high),
    low: finite(record.low),
    close: finite(record.close),
  };
}

function seriesFrom(value: unknown): SeriesPayload["series"][number] {
  const record = asRecord(value);
  if (!record) throw new Error("rejected_series");
  exactKeys(record, seriesKeys);
  if (typeof record.title !== "string" || !titles.has(record.title)) throw new Error("rejected_series");
  if (!Array.isArray(record.points)) throw new Error("rejected_series");
  const title = record.title as SeriesPayload["series"][number]["title"];
  return {
    title,
    points: record.points.map((point) => {
      const row = asRecord(point);
      if (!row) throw new Error("rejected_series");
      exactKeys(row, pointKeys);
      return { time: finite(row.time), value: finite(row.value) };
    }),
  };
}

function markerFrom(value: unknown): SeriesPayload["markers"][number] {
  const record = asRecord(value);
  if (!record) throw new Error("rejected_series");
  exactKeys(record, markerKeys);
  if (typeof record.position !== "string" || !positions.has(record.position)) throw new Error("rejected_series");
  if (typeof record.shape !== "string" || !shapes.has(record.shape)) throw new Error("rejected_series");
  if (typeof record.text !== "string" || !markerText.has(record.text)) throw new Error("rejected_series");
  return {
    time: finite(record.time),
    position: record.position as SeriesPayload["markers"][number]["position"],
    shape: record.shape as SeriesPayload["markers"][number]["shape"],
    text: record.text as SeriesPayload["markers"][number]["text"],
    price: finite(record.price),
  };
}

function exactKeys(record: Record<string, unknown>, allowed: Set<string>) {
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) throw new Error("rejected_series");
  }
}

function finite(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("rejected_series");
  return value;
}
