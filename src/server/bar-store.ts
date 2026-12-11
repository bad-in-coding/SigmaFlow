import "server-only";

import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { SymbolId, TimeframeId } from "@/domain/access";
import type { Candle } from "@/domain/candles";
import { getDb } from "@/server/db";
import { fetchClosedCandles } from "@/server/market-data";
import { barFetches, bars } from "@/server/schema";

const refreshAfterMs = 10 * 60 * 1000;

export async function loadCandles(symbol: SymbolId, timeframe: TimeframeId): Promise<Candle[]> {
  const db = getDb();
  if (!db) throw new Error("database_unconfigured");
  const now = new Date();
  const stored = await readCandles(symbol, timeframe);
  if ((await recentlyFetched(symbol, timeframe, now)) && stored.length > 0) return stored;

  try {
    const fetched = await fetchClosedCandles(symbol, timeframe, now.getTime() / 1000);
    if (fetched.length > 0) await writeCandles(symbol, timeframe, fetched);
    await markFetched(symbol, timeframe, now);
  } catch (error) {
    if (stored.length > 0) return stored;
    throw error;
  }
  return readCandles(symbol, timeframe);
}

async function readCandles(symbol: SymbolId, timeframe: TimeframeId): Promise<Candle[]> {
  const db = getDb();
  if (!db) return [];
  const rows = await db
    .select({
      barTime: bars.barTime,
      open: bars.open,
      high: bars.high,
      low: bars.low,
      close: bars.close,
    })
    .from(bars)
    .where(and(eq(bars.symbol, symbol), eq(bars.timeframe, timeframe)))
    .orderBy(desc(bars.barTime))
    .limit(500);
  return rows.reverse().map((row) => ({
    time: Math.floor(row.barTime.getTime() / 1000),
    open: row.open,
    high: row.high,
    low: row.low,
    close: row.close,
  }));
}

async function writeCandles(symbol: SymbolId, timeframe: TimeframeId, candles: Candle[]): Promise<void> {
  const db = getDb();
  if (!db) throw new Error("database_unconfigured");
  for (let index = 0; index < candles.length; index += 200) {
    const chunk = candles.slice(index, index + 200).map((candle) => ({
      symbol,
      timeframe,
      barTime: new Date(candle.time * 1000),
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
    }));
    await db
      .insert(bars)
      .values(chunk)
      .onConflictDoUpdate({
        target: [bars.symbol, bars.timeframe, bars.barTime],
        set: {
          open: sql`excluded.open`,
          high: sql`excluded.high`,
          low: sql`excluded.low`,
          close: sql`excluded.close`,
        },
      });
  }
}

async function recentlyFetched(symbol: SymbolId, timeframe: TimeframeId, now: Date): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  const [row] = await db
    .select({ fetchedAt: barFetches.fetchedAt })
    .from(barFetches)
    .where(and(eq(barFetches.symbol, symbol), eq(barFetches.timeframe, timeframe)))
    .orderBy(desc(barFetches.fetchedAt))
    .limit(1);
  if (!row) return false;
  return now.getTime() - row.fetchedAt.getTime() < refreshAfterMs;
}

async function markFetched(symbol: SymbolId, timeframe: TimeframeId, now: Date): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db
    .insert(barFetches)
    .values({ symbol, timeframe, fetchedAt: now })
    .onConflictDoUpdate({
      target: [barFetches.symbol, barFetches.timeframe],
      set: { fetchedAt: now },
    });
}

export async function storedBarSummary(): Promise<Array<{ symbol: string; timeframe: string; latest: Date | null; count: number }>> {
  const db = getDb();
  if (!db) return [];
  const rows = await db
    .select({
      symbol: bars.symbol,
      timeframe: bars.timeframe,
      latest: sql<Date | null>`max(${bars.barTime})`,
      count: sql<number>`count(*)::int`,
    })
    .from(bars)
    .groupBy(bars.symbol, bars.timeframe)
    .orderBy(asc(bars.symbol), asc(bars.timeframe));
  return rows.map((row) => ({
    symbol: row.symbol,
    timeframe: row.timeframe,
    latest: row.latest ? new Date(row.latest) : null,
    count: Number(row.count),
  }));
}
