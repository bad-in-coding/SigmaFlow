export default function HomePage() {
  return (
    <>
      <section className="hero">
        <p className="eyebrow">Charting tool</p>
        <h1>The plot, not the study.</h1>
        <p className="lead">
          SigmaFlow is one flagship on a chart we host. A membership draws the labels, the stop, and the target,
          and it sends a bar-close alert. You see the plot. The study stays on the server.
        </p>
        <div className="actions">
          <a className="button" href="/chart">
            Open the chart
          </a>
          <a className="button secondary" href="/pricing">
            Membership
          </a>
        </div>
      </section>
      <section className="section">
        <div className="section-inner">
          <p className="section-label">What is drawn</p>
          <div className="split">
            <article className="card">
              <h2>Labels</h2>
              <p>Long and short marks on the bars you are allowed to see.</p>
            </article>
            <article className="card">
              <h2>Stop</h2>
              <p>A stop level for the label. Some labels hit it.</p>
            </article>
            <article className="card">
              <h2>Target</h2>
              <p>A target level for the label. It is not a promise.</p>
            </article>
          </div>
          <p className="section-label">Membership</p>
          <div className="split">
            <article className="card">
              <h2>Chart</h2>
              <p>One chart. Delayed price bars are stored on the server. The study is not drawn until it is ported.</p>
            </article>
            <article className="card">
              <h2>Alerts</h2>
              <p>On bar close: the symbol, the side, and the prices. An alert is not an order.</p>
            </article>
            <article className="card">
              <h2>Billing</h2>
              <p>Monthly or annual. No lifetime plan. Checkout stays closed until the feed and the port are done.</p>
            </article>
          </div>
          <p className="section-label">Limits</p>
          <div className="card">
            <ul>
              <li>This does not place trades and it does not connect to a broker.</li>
              <li>It is a charting tool, not advice.</li>
              <li>Labels on past bars are hypothetical.</li>
              <li>Delayed candles cover XAUUSD, USTEC100, and BTCUSD. A licensed feed is still required before a sale.</li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
