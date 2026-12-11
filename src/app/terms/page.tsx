export const metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <article className="prose-page">
      <p className="eyebrow">11 December 2026</p>
      <h1>Terms</h1>
      <p>These are the rules of a SigmaFlow membership.</p>

      <h2>The service</h2>
      <p>
        SigmaFlow is a charting tool. A membership lets you view the flagship on our chart and receive bar-close
        alerts. It does not give you the study. You see labels, a stop, and a target.
      </p>

      <h2>Not a broker</h2>
      <p>
        SigmaFlow does not place trades, hold funds, or connect to a broker. An alert is a message. It is not an
        order.
      </p>

      <h2>Not advice</h2>
      <p>
        Nothing on the chart is a recommendation to buy or sell. You can lose money. Some labels hit the stop.
        You are responsible for any decision you make after looking at the chart.
      </p>

      <h2>Hypothetical results</h2>
      <p>
        Labels on past bars, and any performance described around them, are hypothetical. They are not a record of
        an account and they are not a promise of future results. Hypothetical results have limits: they can ignore
        slippage, fees, and the fact that a label was not tradable when it printed.
      </p>

      <h2>One person, one account</h2>
      <p>
        A membership is personal. You may not share it, resell it, or let someone else use your login. You may not
        copy the service or reverse engineer it. If we confirm a membership is shared, we end access. The time left
        in the period is not refunded.
      </p>

      <h2>Billing</h2>
      <p>
        Memberships are monthly or annual. There is no lifetime plan. Stripe handles the card. While checkout is
        closed, these pages are not an offer to sell. When checkout is open, the first purchase can be refunded
        within 7 days. After that, cancel in the billing portal. Access continues until the end of the paid period.
        A refund or a chargeback ends access immediately.
      </p>

      <h2>Alerts</h2>
      <p>
        A bar-close alert names the symbol, the side, and the prices. Delivery can fail or arrive late. We do not
        promise that every label was alerted.
      </p>

      <h2>Changes</h2>
      <p>We may update these terms. The date at the top of this page is the date of the current version.</p>
    </article>
  );
}
