export const SYMBOLS = ["XAUUSD", "USTEC100", "BTCUSD"] as const;
export const TIMEFRAMES = ["1h", "4h", "1d"] as const;
export const PRESETS = ["Conservative", "Standard", "Sensitive"] as const;

export type SymbolId = (typeof SYMBOLS)[number];
export type TimeframeId = (typeof TIMEFRAMES)[number];
export type PresetId = (typeof PRESETS)[number];

export function readSeriesQuery(params: URLSearchParams): { symbol: SymbolId; timeframe: TimeframeId } | null {
  const symbol = params.get("symbol") ?? "XAUUSD";
  const timeframe = params.get("timeframe") ?? "1h";
  const preset = params.get("preset") ?? "Standard";
  if (!includes(SYMBOLS, symbol) || !includes(TIMEFRAMES, timeframe) || !includes(PRESETS, preset)) {
    return null;
  }
  return { symbol, timeframe };
}

function includes<T extends string>(values: readonly T[], value: string): value is T {
  return (values as readonly string[]).includes(value);
}
