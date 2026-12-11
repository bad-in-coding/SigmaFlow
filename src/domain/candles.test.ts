import { describe, expect, it } from "vitest";
import { aggregateCandles, candlesFromBinance, candlesFromYahoo, chartResponse } from "@/domain/candles";

const now = Date.parse("2026-12-11T13:14:00.000Z") / 1000;

describe("candlesFromBinance", () => {
  it("keeps closed klines and drops the bar that is still forming", () => {
    const rows = [
      [Date.parse("2026-12-11T11:00:00.000Z"), "10", "12", "9", "11", "1", Date.parse("2026-12-11T11:59:59.999Z")],
      [Date.parse("2026-12-11T12:00:00.000Z"), "11", "13", "10", "12", "1", Date.parse("2026-12-11T12:59:59.999Z")],
      [Date.parse("2026-12-11T13:00:00.000Z"), "12", "14", "11", "13", "1", Date.parse("2026-12-11T13:59:59.999Z")],
    ];
    const candles = candlesFromBinance(rows, now);
    expect(candles.map((candle) => candle.close)).toEqual([11, 12]);
    expect(candles[0].time).toBe(Date.parse("2026-12-11T11:00:00.000Z") / 1000);
  });
});

describe("candlesFromYahoo", () => {
  it("drops the unfinished hour and a quote printed inside the current hour", () => {
    const hour = (iso: string) => Date.parse(iso) / 1000;
    const body = {
      chart: {
        result: [
          {
            timestamp: [hour("2026-12-11T12:00:00.000Z"), hour("2026-12-11T13:00:00.000Z"), hour("2026-12-11T13:03:07.000Z")],
            indicators: {
              quote: [
                {
                  open: [1, 2, 3],
                  high: [2, 3, 3],
                  low: [0.5, 1.5, 3],
                  close: [1.5, 2.5, 3],
                },
              ],
            },
          },
        ],
        error: null,
      },
    };
    const candles = candlesFromYahoo(body, "1h", now);
    expect(candles).toHaveLength(1);
    expect(candles[0].close).toBe(1.5);
  });

  it("keeps a daily bar from a previous UTC date and drops today's", () => {
    const day = (iso: string) => Date.parse(iso) / 1000;
    const body = {
      chart: {
        result: [
          {
            timestamp: [day("2026-12-10T14:30:00.000Z"), day("2026-12-11T05:00:00.000Z")],
            indicators: { quote: [{ open: [10, 11], high: [12, 13], low: [9, 10], close: [11, 12] }] },
          },
        ],
        error: null,
      },
    };
    const candles = candlesFromYahoo(body, "1d", now);
    expect(candles.map((candle) => candle.close)).toEqual([11]);
  });
});

describe("aggregateCandles", () => {
  it("builds a closed four-hour bar from hourly bars and skips the open window", () => {
    const hour = (iso: string) => Date.parse(iso) / 1000;
    const candles = ["08:00", "09:00", "10:00", "11:00", "12:00"].map((clock, index) => ({
      time: hour(`2026-12-11T${clock}:00.000Z`),
      open: index,
      high: index + 1,
      low: index - 1,
      close: index + 0.5,
    }));
    const aggregated = aggregateCandles(candles, "4h", now);
    expect(aggregated).toHaveLength(1);
    expect(new Date(aggregated[0].time * 1000).toISOString()).toBe("2026-12-11T08:00:00.000Z");
    expect(aggregated[0].open).toBe(0);
    expect(aggregated[0].close).toBe(3.5);
    expect(aggregated[0].high).toBe(4);
    expect(aggregated[0].low).toBe(-1);
  });
});

describe("chartResponse", () => {
  it("returns candles only, with empty study arrays", () => {
    const payload = chartResponse({
      symbol: "BTCUSD",
      timeframe: "1h",
      candles: [{ time: 1_700_000_000, open: 1, high: 2, low: 0.5, close: 1.5 }],
    });
    expect(payload.series).toEqual([]);
    expect(payload.markers).toEqual([]);
    expect(JSON.stringify(payload)).not.toMatch(/BTCUSDT|GC=F|yahoo|binance/i);
  });
});
