"use client";

import { useState } from "react";

const messages: Record<string, string> = {
  checkout_closed: "Checkout is closed.",
  unauthenticated: "Sign in first.",
  billing_not_configured: "Billing is not configured.",
  invalid_request: "Choose a monthly or annual membership.",
  checkout_failed: "Checkout could not be started.",
};

export function CheckoutButton({
  plan,
  disabled,
  label,
}: {
  plan: "monthly" | "annual";
  disabled: boolean;
  label: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const body = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!response.ok || !body?.url) {
        setError(messages[body?.error ?? ""] ?? "Checkout could not be started.");
        setPending(false);
        return;
      }
      window.location.assign(body.url);
    } catch {
      setError("Checkout could not be started.");
      setPending(false);
    }
  }

  return (
    <div className="plan-actions">
      <button className="button" type="button" disabled={disabled || pending} onClick={start}>
        {pending ? "Redirecting…" : label}
      </button>
      {error ? <p className="form-error">{error}</p> : null}
    </div>
  );
}
