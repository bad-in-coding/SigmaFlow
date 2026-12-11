import "server-only";

import { and, eq } from "drizzle-orm";
import { claimDecision, type StoredEventStatus } from "@/domain/claim";
import { getDb } from "@/server/db";
import { stripeEvents } from "@/server/schema";

export async function claimStripeEvent(id: string, type: string): Promise<"process" | "duplicate" | "busy"> {
  const db = getDb();
  if (!db) throw new Error("database_unconfigured");
  const claimed = await db
    .insert(stripeEvents)
    .values({ id, type, status: "processing" })
    .onConflictDoUpdate({
      target: stripeEvents.id,
      set: { status: "processing" },
      setWhere: eq(stripeEvents.status, "failed"),
    })
    .returning({ id: stripeEvents.id });
  if (claimed.length > 0) return "process";

  const [row] = await db
    .select({ status: stripeEvents.status })
    .from(stripeEvents)
    .where(eq(stripeEvents.id, id))
    .limit(1);
  const status = isStoredStatus(row?.status) ? row.status : null;
  const decision = claimDecision(status);
  return decision === "duplicate" ? "duplicate" : "busy";
}

export async function completeStripeEvent(id: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db
    .update(stripeEvents)
    .set({ status: "processed", processedAt: new Date() })
    .where(and(eq(stripeEvents.id, id), eq(stripeEvents.status, "processing")));
}

export async function failStripeEvent(id: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db
    .update(stripeEvents)
    .set({ status: "failed" })
    .where(and(eq(stripeEvents.id, id), eq(stripeEvents.status, "processing")));
}

function isStoredStatus(status: string | undefined): status is StoredEventStatus {
  return status === "processed" || status === "processing" || status === "failed";
}
