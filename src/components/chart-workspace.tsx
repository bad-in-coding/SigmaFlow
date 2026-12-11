"use client";

import { useState } from "react";
import { PRESETS, TIMEFRAMES } from "@/domain/access";
import { ChartPanel } from "@/components/chart-panel";

export function ChartWorkspace({
  entitled,
  summary,
  notice,
}: {
  entitled: boolean;
  summary: string;
  notice: string | null;
}) {
  const [timeframe, setTimeframe] = useState<(typeof TIMEFRAMES)[number]>("1h");
  const [preset, setPreset] = useState<(typeof PRESETS)[number]>("Standard");

  return (
    <section className="chart-page">
      <div className="chart-toolbar">
        <div>
          <p className="eyebrow">Flagship</p>
          <h1>Chart</h1>
        </div>
        <div className="controls">
          <label className="control">
            Symbol
            <input value="SAMPLE" readOnly aria-readonly="true" />
          </label>
          <label className="control">
            Timeframe
            <select value={timeframe} disabled={!entitled} onChange={(event) => setTimeframe(event.target.value as (typeof TIMEFRAMES)[number])}>
              {TIMEFRAMES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="control">
            Preset
            <select value={preset} disabled={!entitled} onChange={(event) => setPreset(event.target.value as (typeof PRESETS)[number])}>
              {PRESETS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {notice ? <p className="banner">{notice}</p> : null}
      <p className="note">{summary}</p>
      {entitled ? (
        <ChartPanel symbol="SAMPLE" timeframe={timeframe} preset={preset} />
      ) : (
        <div className="chart-frame lock">
          <div>
            <h2>The series stays on the server</h2>
            <p>An active membership is required before any plot is sent to the browser.</p>
            <a className="button" href="/pricing">
              View membership
            </a>
          </div>
        </div>
      )}
      <p className="note">SAMPLE is a placeholder symbol. No market feed is connected. Preset names are resolved on the server.</p>
    </section>
  );
}
