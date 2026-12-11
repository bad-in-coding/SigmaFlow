import { asRecord, asString, customerId } from "@/domain/values";

export type FlagshipPlan = "flagship_monthly" | "flagship_annual" | "unknown";

export type BillingCommand =
  | {
      kind: "link_customer";
      clerkUserId: string;
      stripeCustomerId: string;
      email: string | null;
    }
  | {
      kind: "upsert_subscription";
      stripeSubscriptionId: string;
      stripeCustomerId: string;
      stripePriceId: string;
      plan: FlagshipPlan;
      status: string;
      currentPeriodEnd: number | null;
      cancelAtPeriodEnd: boolean;
      clerkUserId: string | null;
    }
  | { kind: "revoke_customer"; stripeCustomerId: string };

export type PriceIds = { monthly?: string; annual?: string };

export type CommandResult =
  | { ok: true; commands: BillingCommand[] }
  | { ok: false; error: "invalid_event" | "unresolved_customer" };

const handled = new Set([
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "charge.refunded",
  "charge.dispute.created",
]);

export function planForPrice(priceId: string, prices: PriceIds): FlagshipPlan {
  if (prices.monthly && priceId === prices.monthly) return "flagship_monthly";
  if (prices.annual && priceId === prices.annual) return "flagship_annual";
  return "unknown";
}

export function commandsForEvent(event: { type: string; object: unknown }, prices: PriceIds): CommandResult {
  if (!handled.has(event.type)) return { ok: true, commands: [] };
  if (event.type === "checkout.session.completed") return linkFromCheckout(event.object);
  if (event.type.startsWith("customer.subscription.")) return subscriptionFrom(event.object, prices);
  if (event.type === "charge.refunded" || event.type === "charge.dispute.created") return revokeFrom(event.object);
  return { ok: true, commands: [] };
}

export async function disputeCustomerId(
  dispute: unknown,
  retrieveCharge: (chargeId: string) => Promise<unknown>,
): Promise<string | null> {
  const record = asRecord(dispute);
  if (!record) return null;
  const charge = record.charge;
  if (typeof charge === "string") {
    const loaded = asRecord(await retrieveCharge(charge));
    return loaded ? customerId(loaded.customer) : null;
  }
  const expanded = asRecord(charge);
  return expanded ? customerId(expanded.customer) : null;
}

function linkFromCheckout(object: unknown): CommandResult {
  const record = asRecord(object);
  if (!record) return { ok: false, error: "invalid_event" };
  const clerkUserId = asString(record.client_reference_id) ?? metadataString(record, "clerk_user_id");
  const stripeCustomerId = customerId(record.customer);
  if (!clerkUserId || !stripeCustomerId) return { ok: false, error: "invalid_event" };
  const details = asRecord(record.customer_details);
  return {
    ok: true,
    commands: [
      {
        kind: "link_customer",
        clerkUserId,
        stripeCustomerId,
        email: details ? asString(details.email) : null,
      },
    ],
  };
}

function subscriptionFrom(object: unknown, prices: PriceIds): CommandResult {
  const record = asRecord(object);
  if (!record) return { ok: false, error: "invalid_event" };
  const stripeSubscriptionId = asString(record.id);
  const stripeCustomerId = customerId(record.customer);
  const status = asString(record.status);
  if (!stripeSubscriptionId || !stripeCustomerId || !status) return { ok: false, error: "invalid_event" };
  const item = firstItem(record.items);
  const stripePriceId = item ? (priceIdFrom(item.price) ?? "missing") : "missing";
  const currentPeriodEnd = item && typeof item.current_period_end === "number" ? item.current_period_end : null;
  return {
    ok: true,
    commands: [
      {
        kind: "upsert_subscription",
        stripeSubscriptionId,
        stripeCustomerId,
        stripePriceId,
        plan: planForPrice(stripePriceId, prices),
        status,
        currentPeriodEnd,
        cancelAtPeriodEnd: record.cancel_at_period_end === true,
        clerkUserId: metadataString(record, "clerk_user_id"),
      },
    ],
  };
}

function revokeFrom(object: unknown): CommandResult {
  const record = asRecord(object);
  if (!record) return { ok: false, error: "invalid_event" };
  const stripeCustomerId = customerId(record.customer);
  if (!stripeCustomerId) return { ok: false, error: "unresolved_customer" };
  return { ok: true, commands: [{ kind: "revoke_customer", stripeCustomerId }] };
}

function firstItem(items: unknown): Record<string, unknown> | null {
  const list = asRecord(items);
  if (!list || !Array.isArray(list.data) || list.data.length === 0) return null;
  return asRecord(list.data[0]);
}

function priceIdFrom(price: unknown): string | null {
  const direct = asString(price);
  if (direct) return direct;
  const record = asRecord(price);
  return record ? asString(record.id) : null;
}

function metadataString(record: Record<string, unknown>, key: string): string | null {
  const metadata = asRecord(record.metadata);
  return metadata ? asString(metadata[key]) : null;
}
