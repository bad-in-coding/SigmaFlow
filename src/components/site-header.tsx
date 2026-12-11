import { clerkConfigured, currentClerkUserId } from "@/server/auth";

export async function SiteHeader() {
  const userId = await currentClerkUserId();
  return (
    <header className="site-header">
      <a className="wordmark" href="/">
        SIGMAFLOW
      </a>
      <nav className="nav" aria-label="Primary">
        <a href="/chart">Chart</a>
        <a href="/pricing">Membership</a>
        {userId ? <a href="/account">Account</a> : null}
        {!userId && clerkConfigured() ? <a href="/sign-in">Sign in</a> : null}
      </nav>
    </header>
  );
}
