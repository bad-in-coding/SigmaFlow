import "server-only";

export function checkoutEnabled(): boolean {
  return process.env.CHECKOUT_ENABLED === "true";
}

export function stripePriceIds(): { monthly?: string; annual?: string } {
  return {
    monthly: process.env.STRIPE_PRICE_MONTHLY || undefined,
    annual: process.env.STRIPE_PRICE_ANNUAL || undefined,
  };
}

export function priceIdForPlan(plan: "monthly" | "annual"): string | null {
  const prices = stripePriceIds();
  return (plan === "monthly" ? prices.monthly : prices.annual) ?? null;
}

export function requestOrigin(request: Request): string {
  const configured = process.env.APP_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "http";
  if (host) return `${proto}://${host}`;
  return new URL(request.url).origin;
}
