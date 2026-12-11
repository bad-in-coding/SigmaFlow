export const metadata = { title: "Disclaimer" };

export default function DisclaimerPage() {
  return (
    <article className="prose-page">
      <p className="eyebrow">11 December 2026</p>
      <h1>Disclaimer</h1>
      <p>SigmaFlow is a charting tool. It is not advice, and it is not a broker.</p>
      <p>
        The chart can show a label, a stop, and a target. Those marks are not a recommendation to trade. You can
        lose money. Some labels hit the stop. Past labels are hypothetical results, not a promise of what happens
        next, and not a record of trades placed for you.
      </p>
      <p>SigmaFlow does not place orders and does not connect to a broker. Alerts are messages, not orders.</p>
      <h2 id="chart-library">Chart library</h2>
      <p>
        Price charts are drawn with Lightweight Charts under the Apache License 2.0. TradingView Lightweight
        Charts™ © 2025 <a href="https://www.tradingview.com/">TradingView, Inc.</a>
      </p>
    </article>
  );
}
