import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import type { BillingCommand } from "@/domain/billing-events";
import { decideEntitlement, nextPastDueSince, type EntitlementDecision, type SubscriptionSnapshot } from "@/domain/entitlement";
import { getDb, type Database } from "@/server/db";
import { entitlements, subscriptions, users } from "@/server/schema";

type Executor = Pick<Database, "insert" | "select" | "update">;

export async function ensureUser(clerkUserId: string, email: string | null): Promise<void> {
  const db = getDb();
  if (!db) return;
  await db
    .insert(users)
    .values({ clerkUserId, email, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: users.clerkUserId,
      set: {
        ...(email ? { email } : {}),
        updatedAt: new Date(),
      },
    });
}

export async function readEntitlement(clerkUserId: string, now = new Date()): Promise<EntitlementDecision> {
  const db = getDb();
  if (!db) return { chart: false, alerts: false, reason: "unavailable" };
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1);
  if (!user) return { chart: false, alerts: false, reason: "none" };
  return db.transaction(async (tx) => recompute(tx, user.id, now));
}

export async function userBilling(clerkUserId: string): Promise<{
  stripeCustomerId: string | null;
  subscriptions: Array<{
    plan: string;
    status: string;
    currentPeriodEnd: Date | null;
    pastDueSince: Date | null;
    accessRevokedAt: Date | null;
    updatedAt: Date;
  }>;
} | null> {
  const db = getDb();
  if (!db) return null;
  const [user] = await db
    .select({ id: users.id, stripeCustomerId: users.stripeCustomerId })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1);
  if (!user) return { stripeCustomerId: null, subscriptions: [] };
  const rows = await db
    .select({
      plan: subscriptions.plan,
      status: subscriptions.status,
      currentPeriodEnd: subscriptions.currentPeriodEnd,
      pastDueSince: subscriptions.pastDueSince,
      accessRevokedAt: subscriptions.accessRevokedAt,
      updatedAt: subscriptions.updatedAt,
    })
    .from(subscriptions)
    .where(eq(subscriptions.userId, user.id));
  return { stripeCustomerId: user.stripeCustomerId, subscriptions: rows };
}

export async function applyCommands(commands: BillingCommand[], now = new Date()): Promise<void> {
  const db = getDb();
  if (!db) throw new Error("database_unconfigured");
  await db.transaction(async (tx) => {
    for (const command of commands) {
      if (command.kind === "link_customer") await linkCustomer(tx, command, now);
      if (command.kind === "upsert_subscription") await upsertSubscription(tx, command, now);
      if (command.kind === "revoke_customer") await revokeCustomer(tx, command.stripeCustomerId, now);
    }
  });
}

async function linkCustomer(
  tx: Executor,
  command: Extract<BillingCommand, { kind: "link_customer" }>,
  now: Date,
) {
  const [user] = await tx
    .insert(users)
    .values({
      clerkUserId: command.clerkUserId,
      email: command.email,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: users.clerkUserId,
      set: {
        ...(command.email ? { email: command.email } : {}),
        updatedAt: now,
      },
    })
    .returning({ id: users.id, stripeCustomerId: users.stripeCustomerId });

  if (user.stripeCustomerId && user.stripeCustomerId !== command.stripeCustomerId) {
    throw new Error("customer_mismatch");
  }
  if (!user.stripeCustomerId) {
    await tx
      .update(users)
      .set({ stripeCustomerId: command.stripeCustomerId, updatedAt: now })
      .where(and(eq(users.id, user.id), isNull(users.stripeCustomerId)));
  }

  await tx
    .update(subscriptions)
    .set({ userId: user.id, updatedAt: now })
    .where(and(eq(subscriptions.stripeCustomerId, command.stripeCustomerId), isNull(subscriptions.userId)));

  await recompute(tx, user.id, now);
}

async function upsertSubscription(
  tx: Executor,
  command: Extract<BillingCommand, { kind: "upsert_subscription" }>,
  now: Date,
) {
  let linkedUserId: string | null = null;
  if (command.clerkUserId) {
    const [user] = await tx
      .insert(users)
      .values({ clerkUserId: command.clerkUserId, updatedAt: now })
      .onConflictDoUpdate({
        target: users.clerkUserId,
        set: { updatedAt: now },
      })
      .returning({ id: users.id });
    linkedUserId = user.id;
  } else {
    const [user] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.stripeCustomerId, command.stripeCustomerId))
      .limit(1);
    linkedUserId = user?.id ?? null;
  }

  const [existing] = await tx
    .select({
      userId: subscriptions.userId,
      pastDueSince: subscriptions.pastDueSince,
      accessRevokedAt: subscriptions.accessRevokedAt,
    })
    .from(subscriptions)
    .where(eq(subscriptions.stripeSubscriptionId, command.stripeSubscriptionId))
    .limit(1);

  const userId = existing?.userId ?? linkedUserId;
  await tx
    .insert(subscriptions)
    .values({
      userId,
      stripeCustomerId: command.stripeCustomerId,
      stripeSubscriptionId: command.stripeSubscriptionId,
      stripePriceId: command.stripePriceId,
      plan: command.plan,
      status: command.status,
      currentPeriodEnd: command.currentPeriodEnd === null ? null : new Date(command.currentPeriodEnd * 1000),
      pastDueSince: nextPastDueSince(existing?.pastDueSince ?? null, command.status, now),
      cancelAtPeriodEnd: command.cancelAtPeriodEnd,
      accessRevokedAt: existing?.accessRevokedAt ?? null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: subscriptions.stripeSubscriptionId,
      set: {
        userId,
        stripeCustomerId: command.stripeCustomerId,
        stripePriceId: command.stripePriceId,
        plan: command.plan,
        status: command.status,
        currentPeriodEnd: command.currentPeriodEnd === null ? null : new Date(command.currentPeriodEnd * 1000),
        pastDueSince: nextPastDueSince(existing?.pastDueSince ?? null, command.status, now),
        cancelAtPeriodEnd: command.cancelAtPeriodEnd,
        updatedAt: now,
      },
    });

  if (userId) await recompute(tx, userId, now);
}

async function revokeCustomer(tx: Executor, stripeCustomerId: string, now: Date) {
  await tx
    .update(subscriptions)
    .set({ accessRevokedAt: now, updatedAt: now })
    .where(and(eq(subscriptions.stripeCustomerId, stripeCustomerId), isNull(subscriptions.accessRevokedAt)));

  const rows = await tx
    .select({ userId: subscriptions.userId })
    .from(subscriptions)
    .where(eq(subscriptions.stripeCustomerId, stripeCustomerId));
  const userIds = [...new Set(rows.map((row) => row.userId).filter((id): id is string => Boolean(id)))];
  for (const userId of userIds) await recompute(tx, userId, now);
}

async function recompute(tx: Executor, userId: string, now: Date): Promise<EntitlementDecision> {
  const rows = await tx.select().from(subscriptions).where(eq(subscriptions.userId, userId));
  const snapshots: SubscriptionSnapshot[] = rows.map((row) => ({
    plan: row.plan,
    status: row.status,
    currentPeriodEnd: row.currentPeriodEnd,
    pastDueSince: row.pastDueSince,
    accessRevokedAt: row.accessRevokedAt,
  }));
  const decision = decideEntitlement(snapshots, now);
  await tx
    .insert(entitlements)
    .values({
      userId,
      chart: decision.chart,
      alerts: decision.alerts,
      reason: decision.reason,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: entitlements.userId,
      set: {
        chart: decision.chart,
        alerts: decision.alerts,
        reason: decision.reason,
        updatedAt: now,
      },
    });
  return decision;
}
