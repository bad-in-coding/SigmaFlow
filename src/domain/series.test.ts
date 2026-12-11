import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readSeriesQuery } from "@/domain/access";
import { toPublicSeries } from "@/domain/series";
import { sampleSeries } from "@/server/series-stub";

const allowedKeys = new Set([
  "symbol",
  "timeframe",
  "candles",
  "time",
  "open",
  "high",
  "low",
  "close",
  "series",
  "title",
  "points",
  "value",
  "markers",
  "position",
  "shape",
  "text",
  "price",
]);

describe("sample series", () => {
  it("returns plot values and markers only", () => {
    const payload = sampleSeries({ symbol: "SAMPLE", timeframe: "1h" });
    expect(toPublicSeries(payload)).toEqual(payload);
    expect(collectKeys(payload).every((key) => allowedKeys.has(key))).toBe(true);
    expect(new Set(payload.series.map((series) => series.title))).toEqual(new Set(["SigmaFlow", "Stop", "Target"]));
    expect(new Set(payload.markers.map((marker) => marker.text))).toEqual(new Set(["Long", "Short"]));
    for (const bar of payload.candles) {
      expect(bar.high).toBeGreaterThanOrEqual(Math.max(bar.open, bar.close));
      expect(bar.low).toBeLessThanOrEqual(Math.min(bar.open, bar.close));
    }
  });

  it("rejects an extra field", () => {
    const payload = sampleSeries({ symbol: "SAMPLE", timeframe: "1h" });
    expect(() => toPublicSeries({ ...payload, note: "hidden" })).toThrow("rejected_series");
  });

  it("accepts a preset label and drops it before the payload is built", () => {
    const query = readSeriesQuery(new URLSearchParams({ symbol: "BTCUSD", timeframe: "4h", preset: "Sensitive" }));
    expect(query).toEqual({ symbol: "BTCUSD", timeframe: "4h" });
    expect(readSeriesQuery(new URLSearchParams({ symbol: "SAMPLE" }))).toBeNull();
    expect(readSeriesQuery(new URLSearchParams({ preset: "fast" }))).toBeNull();
  });

  it("does not store preset names in the sample file", () => {
    const file = readFileSync("src/server/sample-series.json", "utf8");
    expect(file).not.toContain("preset");
    expect(file).not.toContain("Conservative");
  });
});

function collectKeys(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(collectKeys);
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, nested]) => [key, ...collectKeys(nested)]);
  }
  return [];
}
