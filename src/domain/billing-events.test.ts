import { describe, expect, it } from "vitest";
import { commandsForEvent, disputeCustomerId, planForPrice } from "@/domain/billing-events";
import { claimDecision } from "@/domain/claim";

const prices = { monthly: "price_month", annual: "price_year" };

describe("commandsForEvent", () => {
  it("links a customer from checkout and does not grant a subscription", () => {
    const result = commandsForEvent(
      {
        type: "checkout.session.completed",
        object: {
          client_reference_id: "user_123",
          customer: "cus_123",
          customer_details: { email: "ada@example.com" },
        },
      },
      prices,
    );
    expect(result).toEqual({
      ok: true,
      commands: [
        {
          kind: "link_customer",
          clerkUserId: "user_123",
          stripeCustomerId: "cus_123",
          email: "ada@example.com",
        },
      ],
    });
  });

  it("reads the billing period from the subscription item", () => {
    const result = commandsForEvent(
      {
        type: "customer.subscription.updated",
        object: {
          id: "sub_123",
          customer: { id: "cus_123" },
          status: "active",
          cancel_at_period_end: false,
          current_period_end: 1,
          metadata: { clerk_user_id: "user_123" },
          items: { data: [{ current_period_end: 1_780_000_000, price: { id: "price_year" } }] },
        },
      },
      prices,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.commands[0]).toMatchObject({
      kind: "upsert_subscription",
      plan: "flagship_annual",
      currentPeriodEnd: 1_780_000_000,
      clerkUserId: "user_123",
    });
  });

  it("revokes on a refund and refuses a dispute that has no customer", () => {
    expect(commandsForEvent({ type: "charge.refunded", object: { customer: "cus_123" } }, prices)).toEqual({
      ok: true,
      commands: [{ kind: "revoke_customer", stripeCustomerId: "cus_123" }],
    });
    expect(commandsForEvent({ type: "charge.dispute.created", object: { charge: "ch_123" } }, prices)).toEqual({
      ok: false,
      error: "unresolved_customer",
    });
  });

  it("ignores events that do not change membership", () => {
    expect(commandsForEvent({ type: "invoice.paid", object: {} }, prices)).toEqual({ ok: true, commands: [] });
  });
});

describe("disputeCustomerId", () => {
  it("loads the charge when the dispute only has an id", async () => {
    const customer = await disputeCustomerId({ charge: "ch_123" }, async () => ({ customer: { id: "cus_9" } }));
    expect(customer).toBe("cus_9");
  });
});

describe("planForPrice", () => {
  it("maps the two flagship prices and nothing else", () => {
    expect(planForPrice("price_month", prices)).toBe("flagship_monthly");
    expect(planForPrice("price_year", prices)).toBe("flagship_annual");
    expect(planForPrice("price_other", prices)).toBe("unknown");
  });
});

describe("claimDecision", () => {
  it("processes a new or failed event, skips a processed one, and waits on one in flight", () => {
    expect(claimDecision(null)).toBe("process");
    expect(claimDecision("failed")).toBe("process");
    expect(claimDecision("processed")).toBe("duplicate");
    expect(claimDecision("processing")).toBe("busy");
  });
});
