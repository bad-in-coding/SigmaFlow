"use client";

import { SignOutButton } from "@clerk/nextjs";

export function SignOut() {
  return (
    <SignOutButton>
      <button className="button secondary" type="button">
        Sign out
      </button>
    </SignOutButton>
  );
}
