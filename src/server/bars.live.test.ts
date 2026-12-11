import { describe, expect, it } from "vitest";
import type { SymbolId, TimeframeId } from "@/domain/access";
import { chartResponse } from "@/domain/candles";
import { loadCandles } from "@/server/bar-store";

const live = process.env.LIVE_BARS === "1" && Boolean(process.env.DATABASE_URL);

describe.skipIf(!live)("stored public candles", () => {
  it(
    "fetches, stores, and serves closed bars for the three symbols",
    async () => {
      const cases: Array<{ symbol: SymbolId; timeframe: TimeframeId; min: number; floor: number }> = [
        { symbol: "BTCUSD", timeframe: "1h", min: 100, floor: 1_000 },
        { symbol: "BTCUSD", timeframe: "4h", min: 40, floor: 1_000 },
        { symbol: "BTCUSD", timeframe: "1d", min: 30, floor: 1_000 },
        { symbol: "XAUUSD", timeframe: "1h", min: 50, floor: 500 },
        { symbol: "XAUUSD", timeframe: "4h", min: 20, floor: 500 },
        { symbol: "XAUUSD", timeframe: "1d", min: 15, floor: 500 },
        { symbol: "USTEC100", timeframe: "1h", min: 20, floor: 1_000 },
        { symbol: "USTEC100", timeframe: "4h", min: 10, floor: 1_000 },
        { symbol: "USTEC100", timeframe: "1d", min: 15, floor: 1_000 },
      ];
      const now = Date.now() / 1000;
      for (const item of cases) {
        const candles = await loadCandles(item.symbol, item.timeframe);
        expect(candles.length, item.symbol + item.timeframe).toBeGreaterThan(item.min);
        const last = candles[candles.length - 1];
        expect(last.time).toBeLessThan(now);
        expect(last.close).toBeGreaterThan(item.floor);
        expect(last.high).toBeGreaterThanOrEqual(last.low);
        const payload = chartResponse({ symbol: item.symbol, timeframe: item.timeframe, candles });
        expect(payload.series).toEqual([]);
        expect(payload.markers).toEqual([]);
        expect(JSON.stringify(payload)).not.toMatch(/BTCUSDT|GC=F|\^NDX|yahoo|binance/i);
        const again = await loadCandles(item.symbol, item.timeframe);
        expect(again.length).toBe(candles.length);
      }
    },
    90_000,
  );
});
