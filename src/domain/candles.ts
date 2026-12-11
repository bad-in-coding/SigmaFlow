import type { TimeframeId } from "@/domain/access";
import { asRecord } from "@/domain/values";
import { toPublicSeries, type SeriesPayload } from "@/domain/series";

export type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

const stepSeconds: Record<TimeframeId, number> = {
  "1h": 60 * 60,
  "4h": 4 * 60 * 60,
  "1d": 24 * 60 * 60,
};

export function chartResponse(input: {
  symbol: string;
  timeframe: string;
  candles: Candle[];
}): SeriesPayload {
  return toPublicSeries({
    symbol: input.symbol,
    timeframe: input.timeframe,
    candles: input.candles,
    series: [],
    markers: [],
  });
}

export function candlesFromBinance(rows: unknown, nowSeconds: number): Candle[] {
  if (!Array.isArray(rows)) throw new Error("bad_bars");
  const candles: Candle[] = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 7) continue;
    const time = Number(row[0]) / 1000;
    const open = Number(row[1]);
    const high = Number(row[2]);
    const low = Number(row[3]);
    const close = Number(row[4]);
    const closeTime = Number(row[6]) / 1000;
    if (![time, open, high, low, close, closeTime].every(Number.isFinite)) continue;
    if (closeTime >= nowSeconds) continue;
    const candle = normalize({ time, open, high, low, close });
    if (candle) candles.push(candle);
  }
  return candles.sort((left, right) => left.time - right.time);
}

export function candlesFromYahoo(body: unknown, timeframe: TimeframeId, nowSeconds: number): Candle[] {
  const chart = asRecord(asRecord(body)?.chart);
  const result = Array.isArray(chart?.result) ? asRecord(chart.result[0]) : null;
  if (!result || chart?.error) throw new Error("bad_bars");
  if (!Array.isArray(result.timestamp)) throw new Error("bad_bars");
  const indicators = asRecord(result.indicators);
  const quoteList = indicators && Array.isArray(indicators.quote) ? indicators.quote : null;
  const quote = quoteList ? asRecord(quoteList[0]) : null;
  if (!quote) throw new Error("bad_bars");
  const opens = Array.isArray(quote.open) ? quote.open : [];
  const highs = Array.isArray(quote.high) ? quote.high : [];
  const lows = Array.isArray(quote.low) ? quote.low : [];
  const closes = Array.isArray(quote.close) ? quote.close : [];
  const candles: Candle[] = [];
  result.timestamp.forEach((stamp, index) => {
    const time = typeof stamp === "number" ? stamp : Number.NaN;
    const open = numberOrNull(opens[index]);
    const high = numberOrNull(highs[index]);
    const low = numberOrNull(lows[index]);
    const close = numberOrNull(closes[index]);
    if (open === null || high === null || low === null || close === null || !Number.isFinite(time)) return;
    const candle = normalize({ time, open, high, low, close });
    if (!candle || !isClosed(candle, timeframe, nowSeconds)) return;
    candles.push(candle);
  });
  return candles.sort((left, right) => left.time - right.time);
}

export function aggregateCandles(candles: Candle[], timeframe: "4h" | "1d", nowSeconds: number): Candle[] {
  const step = stepSeconds[timeframe];
  const buckets = new Map<number, Candle>();
  for (const candle of [...candles].sort((left, right) => left.time - right.time)) {
    const bucket = Math.floor(candle.time / step) * step;
    const existing = buckets.get(bucket);
    if (!existing) {
      buckets.set(bucket, { time: bucket, open: candle.open, high: candle.high, low: candle.low, close: candle.close });
      continue;
    }
    existing.high = Math.max(existing.high, candle.high);
    existing.low = Math.min(existing.low, candle.low);
    existing.close = candle.close;
  }
  return [...buckets.values()]
    .filter((candle) => isClosed(candle, timeframe, nowSeconds))
    .sort((left, right) => left.time - right.time);
}

export function isClosed(candle: Candle, timeframe: TimeframeId, nowSeconds: number): boolean {
  if (timeframe === "1d") {
    const barDay = new Date(candle.time * 1000).toISOString().slice(0, 10);
    const today = new Date(nowSeconds * 1000).toISOString().slice(0, 10);
    return barDay < today;
  }
  return candle.time + stepSeconds[timeframe] <= nowSeconds;
}

function normalize(candle: Candle): Candle | null {
  if (!(candle.high >= candle.low && candle.high >= candle.open && candle.high >= candle.close && candle.low <= candle.open && candle.low <= candle.close)) {
    return null;
  }
  return candle;
}

function numberOrNull(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return value;
}
