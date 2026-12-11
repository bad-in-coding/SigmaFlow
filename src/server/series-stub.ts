import "server-only";

import { toPublicSeries, type SeriesPayload } from "@/domain/series";
import sampleFile from "@/server/sample-series.json";

/**
 * Fixed sample bars for the chart shell.
 * The flagship study is not in this repository.
 * This module stays on the server. Callers may return only the public series.
 */
export function sampleSeries(input: { symbol: string; timeframe: string }): SeriesPayload {
  return toPublicSeries({
    symbol: input.symbol,
    timeframe: input.timeframe,
    candles: sampleFile.candles,
    series: sampleFile.series,
    markers: sampleFile.markers,
  });
}
