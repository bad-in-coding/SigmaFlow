import { describe, expect, it } from "vitest";
import { decideEntitlement, nextPastDueSince, PAST_DUE_GRACE_MS, type SubscriptionSnapshot } from "@/domain/entitlement";

const now = new Date("2026-06-01T00:00:00.000Z");

function subscription(overrides: Partial<SubscriptionSnapshot> = {}): SubscriptionSnapshot {
  return {
    plan: "flagship_monthly",
    status: "active",
    currentPeriodEnd: new Date("2026-07-01T00:00:00.000Z"),
    pastDueSince: null,
    accessRevokedAt: null,
    ...overrides,
  };
}

describe("decideEntitlement", () => {
  it("turns chart and alerts on together for an active flagship", () => {
    const decision = decideEntitlement([subscription()], now);
    expect(decision).toEqual({ chart: true, alerts: true, reason: "active" });
  });

  it("keeps unpaid, incomplete, and trialing off", () => {
    for (const status of ["incomplete", "incomplete_expired", "unpaid", "paused", "trialing"]) {
      const decision = decideEntitlement([subscription({ status })], now);
      expect(decision.chart).toBe(false);
      expect(decision.alerts).toBe(false);
      expect(decision.reason).toBe(status);
    }
  });

  it("allows a three-day past-due window and then turns access off", () => {
    const inside = decideEntitlement(
      [subscription({ status: "past_due", pastDueSince: new Date(now.getTime() - PAST_DUE_GRACE_MS) })],
      now,
    );
    const outside = decideEntitlement(
      [subscription({ status: "past_due", pastDueSince: new Date(now.getTime() - PAST_DUE_GRACE_MS - 1) })],
      now,
    );
    const missing = decideEntitlement([subscription({ status: "past_due", pastDueSince: null })], now);
    expect(inside.chart).toBe(true);
    expect(inside.reason).toBe("past_due_grace");
    expect(outside).toMatchObject({ chart: false, alerts: false, reason: "past_due" });
    expect(missing.chart).toBe(false);
  });

  it("keeps a canceled membership until the period ends", () => {
    const open = decideEntitlement(
      [subscription({ status: "canceled", currentPeriodEnd: new Date(now.getTime() + 1000) })],
      now,
    );
    const closed = decideEntitlement(
      [subscription({ status: "canceled", currentPeriodEnd: now })],
      now,
    );
    expect(open).toMatchObject({ chart: true, alerts: true, reason: "canceled_until_period_end" });
    expect(closed).toMatchObject({ chart: false, alerts: false, reason: "canceled" });
  });

  it("turns access off immediately after a refund or dispute", () => {
    const decision = decideEntitlement([subscription({ accessRevokedAt: now })], now);
    expect(decision).toMatchObject({ chart: false, alerts: false, reason: "revoked" });
  });

  it("does not grant an unknown price", () => {
    const decision = decideEntitlement([subscription({ plan: "unknown" })], now);
    expect(decision.chart).toBe(false);
  });

  it("grants when any subscription is active", () => {
    const decision = decideEntitlement(
      [subscription({ accessRevokedAt: now, status: "active" }), subscription({ plan: "flagship_annual" })],
      now,
    );
    expect(decision.reason).toBe("active");
  });

  it("returns none when there is no subscription", () => {
    expect(decideEntitlement([], now).reason).toBe("none");
  });
});

describe("nextPastDueSince", () => {
  it("starts the grace clock on the first past-due observation and clears it afterwards", () => {
    expect(nextPastDueSince(null, "past_due", now)).toEqual(now);
    const earlier = new Date("2026-05-30T00:00:00.000Z");
    expect(nextPastDueSince(earlier, "past_due", now)).toEqual(earlier);
    expect(nextPastDueSince(earlier, "active", now)).toBeNull();
  });
});
