import "server-only";

import { auth, currentUser } from "@clerk/nextjs/server";

export function clerkConfigured(): boolean {
  return Boolean(process.env.CLERK_SECRET_KEY && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
}

export async function currentClerkUserId(): Promise<string | null> {
  if (!clerkConfigured()) return null;
  const state = await auth();
  return state.userId;
}

export async function currentClerkEmail(): Promise<string | null> {
  if (!clerkConfigured()) return null;
  const user = await currentUser();
  return user?.primaryEmailAddress?.emailAddress ?? null;
}

export function isAdmin(userId: string | null): boolean {
  if (!userId) return false;
  const ids = (process.env.ADMIN_CLERK_USER_IDS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return ids.includes(userId);
}
