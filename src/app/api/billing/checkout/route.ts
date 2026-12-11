import { z } from "zod";
import { clerkConfigured, currentClerkEmail, currentClerkUserId } from "@/server/auth";
import { ensureUser } from "@/server/billing";
import { checkoutEnabled, priceIdForPlan, requestOrigin } from "@/server/config";
import { getDb } from "@/server/db";
import { jsonError, jsonOk } from "@/server/http";
import { users } from "@/server/schema";
import { getStripe } from "@/server/stripe";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ plan: z.enum(["monthly", "annual"]) });

export async function POST(request: Request) {
  if (!checkoutEnabled()) return jsonError("checkout_closed", 403);
  if (!clerkConfigured()) return jsonError("unauthenticated", 401);

  const userId = await currentClerkUserId();
  if (!userId) return jsonError("unauthenticated", 401);

  const stripe = getStripe();
  const db = getDb();
  if (!stripe || !db) return jsonError("billing_not_configured", 503);

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return jsonError("invalid_request", 400);
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return jsonError("invalid_request", 400);

  const priceId = priceIdForPlan(parsed.data.plan);
  if (!priceId) return jsonError("billing_not_configured", 503);

  const email = await currentClerkEmail();
  await ensureUser(userId, email);
  const customerId = await stripeCustomerId(userId, email, stripe);
  const origin = requestOrigin(request);

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: userId,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${origin}/chart?checkout=success`,
      cancel_url: `${origin}/pricing?checkout=canceled`,
      billing_address_collection: "required",
      customer_update: { address: "auto", name: "auto" },
      automatic_tax: { enabled: true },
      metadata: { clerk_user_id: userId, plan: parsed.data.plan },
      subscription_data: { metadata: { clerk_user_id: userId, plan: parsed.data.plan } },
    });
    if (!session.url) return jsonError("checkout_failed", 502);
    return jsonOk({ url: session.url });
  } catch {
    console.error("stripe checkout failed", userId);
    return jsonError("checkout_failed", 502);
  }
}

async function stripeCustomerId(
  userId: string,
  email: string | null,
  stripe: NonNullable<ReturnType<typeof getStripe>>,
): Promise<string> {
  const db = getDb();
  if (!db) throw new Error("database_unconfigured");
  const [existing] = await db
    .select({ id: users.id, stripeCustomerId: users.stripeCustomerId })
    .from(users)
    .where(eq(users.clerkUserId, userId))
    .limit(1);
  if (existing?.stripeCustomerId) return existing.stripeCustomerId;

  const created = await stripe.customers.create({
    email: email ?? undefined,
    metadata: { clerk_user_id: userId },
  });
  await db
    .update(users)
    .set({ stripeCustomerId: created.id, updatedAt: new Date() })
    .where(eq(users.clerkUserId, userId));
  const [saved] = await db
    .select({ stripeCustomerId: users.stripeCustomerId })
    .from(users)
    .where(eq(users.clerkUserId, userId))
    .limit(1);
  return saved?.stripeCustomerId ?? created.id;
}
