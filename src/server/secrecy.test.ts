import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const banned = [
  /embed-widget/,
  /charting_library/,
  /tv\.js/,
  /advanced charts/i,
  /invite-only/i,
  /pinets/i,
  /\.pine\b/,
  /\bindicator\s*\(/,
  /\bstrategy\s*\(/,
  /tradingview\.com\/widget/,
];

describe("product surface", () => {
  it("does not embed a chart widget or ship a study", () => {
    const files = walk("src");
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const pattern of banned) {
        expect(text, `${file} matches ${pattern}`).not.toMatch(pattern);
      }
      if (text.includes("Conservative")) {
        expect(text, file).not.toMatch(/Conservative[^\n]{0,40}\d/);
      }
    }
  });

  it("keeps vendor tickers and hosts off the pages", () => {
    const files = walk("src").filter((file) => file.startsWith("src/app/") || file.startsWith("src/components/"));
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/BTCUSDT|GC=F|\^NDX|binance\.vision|finance\.yahoo/);
    }
  });

  it("keeps the chart canvas free of the library mark and draws only supplied points", () => {
    const chart = readFileSync("src/components/chart-panel.tsx", "utf8");
    expect(chart).toContain("attributionLogo: false");
    expect(chart.toLowerCase()).not.toContain("tradingview");
    expect(chart).not.toContain("sample-series");
    expect(chart).not.toContain("111.87");
  });

  it("does not grant the chart from the checkout return query", () => {
    const page = readFileSync("src/app/chart/page.tsx", "utf8");
    expect(page).toContain("readEntitlement");
    expect(page).not.toMatch(/checkout[^\n]*entitled\s*=\s*true/);
  });

  it("keeps the studies table to metadata", () => {
    const sql = readFileSync("db/migrations/0001_init.sql", "utf8");
    for (const name of ["users", "subscriptions", "entitlements", "studies", "stripe_events"]) {
      expect(sql).toContain(`CREATE TABLE ${name}`);
    }
    const studies = sql.slice(sql.indexOf("CREATE TABLE studies"), sql.indexOf("CREATE TABLE stripe_events"));
    for (const word of ["source", "formula", "pine", "parameter", "lookback", "preset"]) {
      expect(studies.toLowerCase()).not.toContain(word);
    }
  });

  it("depends on Lightweight Charts and not a paid charting package", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { dependencies: Record<string, string> };
    expect(pkg.dependencies["lightweight-charts"]).toBeTruthy();
    expect(pkg.dependencies["@tradingview/charting-library"]).toBeUndefined();
  });
});

function walk(directory: string): string[] {
  const entries = readdirSync(directory);
  return entries.flatMap((entry) => {
    const full = path.join(directory, entry);
    if (statSync(full).isDirectory()) return walk(full);
    if (full.endsWith(".test.ts")) return [];
    return full.endsWith(".ts") || full.endsWith(".tsx") || full.endsWith(".sql") || full.endsWith(".json") ? [full] : [];
  });
}
