export const PAST_DUE_GRACE_MS = 3 * 24 * 60 * 60 * 1000;

export type SubscriptionSnapshot = {
  plan: string;
  status: string;
  currentPeriodEnd: Date | null;
  pastDueSince: Date | null;
  accessRevokedAt: Date | null;
};

export type EntitlementDecision = {
  chart: boolean;
  alerts: boolean;
  reason: string;
};

const deniedRank = [
  "revoked",
  "past_due",
  "canceled",
  "unpaid",
  "incomplete",
  "incomplete_expired",
  "paused",
  "trialing",
  "none",
];

export function decideEntitlement(
  subscriptions: SubscriptionSnapshot[],
  now: Date,
): EntitlementDecision {
  const decisions = subscriptions.map((subscription) => decideSubscription(subscription, now));
  const granted = decisions.find((decision) => decision.chart);
  if (granted) return granted;
  if (decisions.length === 0) return denied("none");
  return decisions.slice().sort((left, right) => rank(left.reason) - rank(right.reason))[0];
}

export function nextPastDueSince(previous: Date | null, status: string, now: Date): Date | null {
  if (status !== "past_due") return null;
  return previous ?? now;
}

function decideSubscription(subscription: SubscriptionSnapshot, now: Date): EntitlementDecision {
  if (subscription.accessRevokedAt) return denied("revoked");
  if (subscription.plan !== "flagship_monthly" && subscription.plan !== "flagship_annual") {
    return denied("unpaid");
  }
  if (subscription.status === "active") return granted("active");
  if (subscription.status === "past_due") {
    const since = subscription.pastDueSince;
    if (since && now.getTime() - since.getTime() <= PAST_DUE_GRACE_MS) return granted("past_due_grace");
    return denied("past_due");
  }
  if (subscription.status === "canceled") {
    const end = subscription.currentPeriodEnd;
    if (end && now.getTime() < end.getTime()) return granted("canceled_until_period_end");
    return denied("canceled");
  }
  if (
    subscription.status === "incomplete" ||
    subscription.status === "incomplete_expired" ||
    subscription.status === "unpaid" ||
    subscription.status === "paused" ||
    subscription.status === "trialing"
  ) {
    return denied(subscription.status);
  }
  return denied("unpaid");
}

function granted(reason: string): EntitlementDecision {
  return { chart: true, alerts: true, reason };
}

function denied(reason: string): EntitlementDecision {
  return { chart: false, alerts: false, reason };
}

function rank(reason: string): number {
  const index = deniedRank.indexOf(reason);
  return index === -1 ? deniedRank.length : index;
}
