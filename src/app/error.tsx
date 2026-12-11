"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="missing">
      <h1>This page could not be loaded</h1>
      <p>Try again. If it keeps failing, the database or sign-in service may be unavailable.</p>
      <button className="button" type="button" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
