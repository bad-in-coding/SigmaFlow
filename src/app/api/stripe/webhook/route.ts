import { commandsForEvent, disputeCustomerId } from "@/domain/billing-events";
import { applyCommands } from "@/server/billing";
import { stripePriceIds } from "@/server/config";
import { jsonError, jsonOk } from "@/server/http";
import { getStripe } from "@/server/stripe";
import { claimStripeEvent, completeStripeEvent, failStripeEvent } from "@/server/stripe-events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return jsonError("billing_not_configured", 500);

  const signature = request.headers.get("stripe-signature");
  if (!signature) return jsonError("invalid_signature", 400);

  const payload = await request.text();
  let event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, secret);
  } catch {
    return jsonError("invalid_signature", 400);
  }

  let object: unknown = event.data.object;
  if (event.type === "charge.dispute.created") {
    try {
      const customer = await disputeCustomerId(event.data.object, async (chargeId) => stripe.charges.retrieve(chargeId));
      if (!customer) return jsonError("unresolved_customer", 500);
      object = { customer };
    } catch {
      console.error("stripe dispute lookup failed", event.id);
      return jsonError("failed", 500);
    }
  }

  const parsed = commandsForEvent({ type: event.type, object }, stripePriceIds());
  if (!parsed.ok) {
    console.error("stripe event rejected", event.id, event.type, parsed.error);
    return jsonError(parsed.error, 500);
  }

  let claim: "process" | "duplicate" | "busy";
  try {
    claim = await claimStripeEvent(event.id, event.type);
  } catch {
    console.error("stripe event claim failed", event.id, event.type);
    return jsonError("failed", 500);
  }
  if (claim === "duplicate") return jsonOk({ received: true, duplicate: true });
  if (claim === "busy") return jsonError("busy", 500);

  try {
    await applyCommands(parsed.commands);
    await completeStripeEvent(event.id);
    return jsonOk({ received: true });
  } catch {
    console.error("stripe event apply failed", event.id, event.type);
    await failStripeEvent(event.id);
    return jsonError("failed", 500);
  }
}
