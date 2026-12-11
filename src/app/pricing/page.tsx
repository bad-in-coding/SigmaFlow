import { CheckoutButton } from "@/components/checkout-button";
import { clerkConfigured, currentClerkUserId } from "@/server/auth";
import { checkoutEnabled } from "@/server/config";

export const metadata = { title: "Membership" };

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const query = await searchParams;
  const open = checkoutEnabled();
  const signedIn = Boolean(await currentClerkUserId());

  return (
    <section className="prose-page">
      <p className="eyebrow">Membership</p>
      <h1>Monthly or annual.</h1>
      <p>
        One membership covers the chart and bar-close alerts. The price is not published until the data license is
        signed. Checkout is {open ? "open" : "closed"}.
      </p>
      {query.checkout === "canceled" ? <p className="banner">Checkout was canceled. No charge was made from this page.</p> : null}
      <div className="plans">
        <article className="plan">
          <h2>Monthly</h2>
          <p>The flagship chart and bar-close alerts, billed each month.</p>
          <PlanAction plan="monthly" open={open} signedIn={signedIn} />
        </article>
        <article className="plan">
          <h2>Annual</h2>
          <p>The same membership, billed once a year. There is no lifetime plan.</p>
          <PlanAction plan="annual" open={open} signedIn={signedIn} />
        </article>
      </div>
      <div className="faq">
        <article>
          <h2>What do alerts say?</h2>
          <p>The symbol, the side, and the prices. They do not explain the study, and they are not orders.</p>
        </article>
        <article>
          <h2>Does this place trades?</h2>
          <p>No. SigmaFlow does not connect to a broker.</p>
        </article>
        <article>
          <h2>When can I pay?</h2>
          <p>When checkout is open. Opening it waits on the data license and the server-side port.</p>
        </article>
      </div>
      {!clerkConfigured() ? <p className="note">Sign-in is not configured in this environment.</p> : null}
    </section>
  );
}

function PlanAction({
  plan,
  open,
  signedIn,
}: {
  plan: "monthly" | "annual";
  open: boolean;
  signedIn: boolean;
}) {
  if (!open) return <CheckoutButton plan={plan} disabled label="Checkout is closed" />;
  if (!signedIn) {
    return (
      <a className="button" href="/sign-in?redirect_url=/pricing">
        Sign in to subscribe
      </a>
    );
  }
  return <CheckoutButton plan={plan} disabled={false} label="Continue to checkout" />;
}
