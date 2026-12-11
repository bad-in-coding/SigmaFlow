import { currentClerkUserId } from "@/server/auth";
import { userBilling } from "@/server/billing";
import { requestOrigin } from "@/server/config";
import { jsonError, jsonOk } from "@/server/http";
import { getStripe } from "@/server/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const userId = await currentClerkUserId();
  if (!userId) return jsonError("unauthenticated", 401);

  const stripe = getStripe();
  if (!stripe) return jsonError("billing_not_configured", 503);

  const billing = await userBilling(userId);
  if (!billing?.stripeCustomerId) return jsonError("no_billing_account", 409);

  try {
    const session = await stripe.billingPortal.sessions.create({
      customer: billing.stripeCustomerId,
      return_url: `${requestOrigin(request)}/account`,
    });
    return jsonOk({ url: session.url });
  } catch {
    console.error("stripe portal failed", userId);
    return jsonError("portal_failed", 502);
  }
}
