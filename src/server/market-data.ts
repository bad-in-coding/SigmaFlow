import "server-only";

import type { SymbolId, TimeframeId } from "@/domain/access";
import { aggregateCandles, candlesFromBinance, candlesFromYahoo, type Candle } from "@/domain/candles";

const binanceIntervals: Record<TimeframeId, string> = {
  "1h": "1h",
  "4h": "4h",
  "1d": "1d",
};

const yahooTickers: Record<Exclude<SymbolId, "BTCUSD">, string> = {
  XAUUSD: "GC=F",
  USTEC100: "^NDX",
};

export async function fetchClosedCandles(symbol: SymbolId, timeframe: TimeframeId, nowSeconds: number): Promise<Candle[]> {
  if (symbol === "BTCUSD") return fetchBinance(timeframe, nowSeconds);
  if (timeframe === "4h") {
    const hourly = await fetchYahoo(symbol, "1h", nowSeconds);
    return aggregateCandles(hourly, "4h", nowSeconds);
  }
  return fetchYahoo(symbol, timeframe, nowSeconds);
}

async function fetchBinance(timeframe: TimeframeId, nowSeconds: number): Promise<Candle[]> {
  const url = new URL("https://data-api.binance.vision/api/v3/klines");
  url.searchParams.set("symbol", "BTCUSDT");
  url.searchParams.set("interval", binanceIntervals[timeframe]);
  url.searchParams.set("limit", "500");
  const body = await getJson(url);
  return candlesFromBinance(body, nowSeconds);
}

async function fetchYahoo(symbol: Exclude<SymbolId, "BTCUSD">, timeframe: "1h" | "1d", nowSeconds: number): Promise<Candle[]> {
  const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooTickers[symbol])}`);
  url.searchParams.set("interval", timeframe);
  url.searchParams.set("range", timeframe === "1h" ? "1mo" : "2y");
  const body = await getJson(url);
  return candlesFromYahoo(body, timeframe, nowSeconds);
}

async function getJson(url: URL): Promise<unknown> {
  const response = await fetch(url, {
    headers: { accept: "application/json", "user-agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(12_000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("bad_bars");
  return response.json();
}
