"use client";

import { useState } from "react";

const messages: Record<string, string> = {
  unauthenticated: "Sign in first.",
  billing_not_configured: "Billing is not configured.",
  no_billing_account: "A billing account is created at checkout.",
  portal_failed: "The billing portal could not be opened.",
};

export function PortalButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/billing/portal", { method: "POST" });
      const body = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!response.ok || !body?.url) {
        setError(messages[body?.error ?? ""] ?? "The billing portal could not be opened.");
        setPending(false);
        return;
      }
      window.location.assign(body.url);
    } catch {
      setError("The billing portal could not be opened.");
      setPending(false);
    }
  }

  return (
    <div>
      <button className="button" type="button" disabled={pending} onClick={open}>
        {pending ? "Opening…" : "Manage billing"}
      </button>
      {error ? <p className="form-error">{error}</p> : null}
    </div>
  );
}
