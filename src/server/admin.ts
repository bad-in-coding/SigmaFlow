import "server-only";

import { asc, desc } from "drizzle-orm";
import { decideEntitlement, type SubscriptionSnapshot } from "@/domain/entitlement";
import { getDb } from "@/server/db";
import { stripeEvents, studies, subscriptions, users } from "@/server/schema";

export type AdminCustomer = {
  email: string | null;
  clerkUserId: string;
  plan: string | null;
  status: string | null;
  currentPeriodEnd: Date | null;
  chart: boolean;
  alerts: boolean;
  reason: string;
};

export type AdminEvent = {
  id: string;
  type: string;
  status: string;
  receivedAt: Date;
};

export type AdminStudy = {
  id: string;
  displayName: string;
  surface: string;
  status: string;
};

export async function adminSnapshot(now = new Date()): Promise<{
  customers: AdminCustomer[];
  events: AdminEvent[];
  studies: AdminStudy[];
} | null> {
  const db = getDb();
  if (!db) return null;

  const userRows = await db
    .select({
      email: users.email,
      clerkUserId: users.clerkUserId,
      userId: users.id,
    })
    .from(users)
    .orderBy(desc(users.createdAt));

  const subscriptionRows = await db.select().from(subscriptions);
  const byUser = new Map<string, typeof subscriptionRows>();
  for (const row of subscriptionRows) {
    if (!row.userId) continue;
    const list = byUser.get(row.userId) ?? [];
    list.push(row);
    byUser.set(row.userId, list);
  }

  const customers = userRows.map((user) => {
    const rows = byUser.get(user.userId) ?? [];
    const snapshots: SubscriptionSnapshot[] = rows.map(toSnapshot);
    const decision = decideEntitlement(snapshots, now);
    const granting = rows.find((row) => decideEntitlement([toSnapshot(row)], now).chart);
    const latest = rows.slice().sort((left, right) => right.updatedAt.getTime() - left.updatedAt.getTime())[0];
    const shown = granting ?? latest ?? null;
    return {
      email: user.email,
      clerkUserId: user.clerkUserId,
      plan: shown?.plan ?? null,
      status: shown?.status ?? null,
      currentPeriodEnd: shown?.currentPeriodEnd ?? null,
      chart: decision.chart,
      alerts: decision.alerts,
      reason: decision.reason,
    };
  });

  const events = await db
    .select({
      id: stripeEvents.id,
      type: stripeEvents.type,
      status: stripeEvents.status,
      receivedAt: stripeEvents.receivedAt,
    })
    .from(stripeEvents)
    .orderBy(desc(stripeEvents.receivedAt))
    .limit(25);

  const studyRows = await db
    .select({
      id: studies.id,
      displayName: studies.displayName,
      surface: studies.surface,
      status: studies.status,
    })
    .from(studies)
    .orderBy(asc(studies.id));

  return { customers, events, studies: studyRows };
}

function toSnapshot(row: {
  plan: string;
  status: string;
  currentPeriodEnd: Date | null;
  pastDueSince: Date | null;
  accessRevokedAt: Date | null;
}): SubscriptionSnapshot {
  return {
    plan: row.plan,
    status: row.status,
    currentPeriodEnd: row.currentPeriodEnd,
    pastDueSince: row.pastDueSince,
    accessRevokedAt: row.accessRevokedAt,
  };
}
