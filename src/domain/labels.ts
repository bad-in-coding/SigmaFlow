import type { EntitlementDecision } from "@/domain/entitlement";

export function entitlementSummary(decision: EntitlementDecision): string {
  switch (decision.reason) {
    case "active":
      return "Membership is active.";
    case "past_due_grace":
      return "Payment is past due. Chart and alerts stay on for three days from the failed payment.";
    case "canceled_until_period_end":
      return "The membership is canceled and stays on until the paid period ends.";
    case "past_due":
      return "Payment is past due. The three-day window has ended.";
    case "canceled":
      return "The membership has ended.";
    case "revoked":
      return "Access ended because the payment was refunded or disputed.";
    case "unavailable":
      return "Membership status is unavailable.";
    default:
      return "No active membership.";
  }
}

export function planLabel(plan: string | null): string {
  if (plan === "flagship_monthly") return "Monthly";
  if (plan === "flagship_annual") return "Annual";
  if (plan === "unknown") return "Unknown price";
  return "None";
}
