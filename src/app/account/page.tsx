import { redirect } from "next/navigation";
import { PortalButton } from "@/components/portal-button";
import { SignOut } from "@/components/sign-out-button";
import { entitlementSummary, planLabel } from "@/domain/labels";
import { decideEntitlement } from "@/domain/entitlement";
import { clerkConfigured, currentClerkEmail, currentClerkUserId } from "@/server/auth";
import { ensureUser, readEntitlement, userBilling } from "@/server/billing";

export const metadata = { title: "Account", robots: { index: false, follow: false } };

export default async function AccountPage() {
  if (!clerkConfigured()) {
    return (
      <section className="missing">
        <h1>Sign-in is not configured</h1>
        <p>Add Clerk keys to open an account.</p>
      </section>
    );
  }

  const userId = await currentClerkUserId();
  if (!userId) redirect("/sign-in");
  const email = await currentClerkEmail();
  await ensureUser(userId, email);
  const decision = await readEntitlement(userId);
  const billing = await userBilling(userId);
  const rows = billing?.subscriptions ?? [];
  const shown = rows.find((row) => decideEntitlement([row], new Date()).chart) ?? rows[0] ?? null;

  return (
    <section className="prose-page">
      <p className="eyebrow">Account</p>
      <h1>{email ?? "Signed in"}</h1>
      <p>{entitlementSummary(decision)}</p>
      <p>
        Chart: <span className={decision.chart ? "status-on" : "status-off"}>{decision.chart ? "On" : "Off"}</span>
        {" · "}
        Alerts: <span className={decision.alerts ? "status-on" : "status-off"}>{decision.alerts ? "On" : "Off"}</span>
        {" · "}
        Plan: {planLabel(shown?.plan ?? null)}
        {shown?.status ? ` · ${shown.status}` : ""}
      </p>
      {shown?.currentPeriodEnd ? <p>Paid through {formatUtc(shown.currentPeriodEnd)}.</p> : null}
      <div className="actions">
        <PortalButton />
        <SignOut />
      </div>
      <h2>Bar-close alerts</h2>
      <p>
        {email
          ? `When alerts run, they go to ${email}.`
          : "Add an email to your sign-in before alerts can be addressed to you."}{" "}
        They are not being sent. The worker is not running, and no market feed is connected. A message will name
        the symbol, the side, and the prices. It will not be an order.
      </p>
    </section>
  );
}

function formatUtc(value: Date): string {
  return `${value.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}
