import { redirect } from "next/navigation";
import { ChartWorkspace } from "@/components/chart-workspace";
import { entitlementSummary } from "@/domain/labels";
import { clerkConfigured, currentClerkEmail, currentClerkUserId } from "@/server/auth";
import { ensureUser, readEntitlement } from "@/server/billing";

export const metadata = { title: "Chart" };

export default async function ChartPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const query = await searchParams;
  if (!clerkConfigured()) {
    return (
      <section className="missing">
        <h1>Sign-in is not configured</h1>
        <p>Add Clerk keys before opening the chart. The series is not sent without a membership.</p>
      </section>
    );
  }

  const userId = await currentClerkUserId();
  if (!userId) redirect("/sign-in");

  await ensureUser(userId, await currentClerkEmail());
  const decision = await readEntitlement(userId);
  const notice =
    query.checkout === "success"
      ? "Checkout returned. The chart opens when the membership is active."
      : query.checkout === "canceled"
        ? "Checkout was canceled."
        : null;

  return <ChartWorkspace entitled={decision.chart} summary={entitlementSummary(decision)} notice={notice} />;
}
