import { redirect } from "next/navigation";
import { planLabel } from "@/domain/labels";
import { adminSnapshot } from "@/server/admin";
import { storedBarSummary } from "@/server/bar-store";
import { clerkConfigured, currentClerkUserId, isAdmin } from "@/server/auth";

export const metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminPage() {
  if (!clerkConfigured()) {
    return (
      <section className="missing">
        <h1>Sign-in is not configured</h1>
        <p>Admin stays closed until Clerk is configured.</p>
      </section>
    );
  }

  const userId = await currentClerkUserId();
  if (!userId) redirect("/sign-in");
  if (!isAdmin(userId)) {
    return (
      <section className="missing">
        <h1>No admin access</h1>
        <p>This account cannot view customers.</p>
      </section>
    );
  }

  const snapshot = await adminSnapshot();
  const storedBars = await storedBarSummary();
  return (
    <section className="admin-page">
      <p className="eyebrow">Admin sketch</p>
      <h1>Customers</h1>
      <p className="note">
        Entitlement is computed from subscription rows. Feed health, parity fixtures, and alert failures are not in
        this shell.
      </p>
      {!snapshot ? <p>Connect a database to load customers.</p> : null}
      {snapshot ? (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Plan</th>
                  <th>Status</th>
                  <th>Period end</th>
                  <th>Chart</th>
                  <th>Alerts</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.customers.length === 0 ? (
                  <tr>
                    <td colSpan={7}>No customers yet.</td>
                  </tr>
                ) : (
                  snapshot.customers.map((customer) => (
                    <tr key={customer.clerkUserId}>
                      <td>{customer.email ?? customer.clerkUserId}</td>
                      <td>{planLabel(customer.plan)}</td>
                      <td>{customer.status ?? "—"}</td>
                      <td>{formatUtc(customer.currentPeriodEnd)}</td>
                      <td className={customer.chart ? "status-on" : "status-off"}>{customer.chart ? "On" : "Off"}</td>
                      <td className={customer.alerts ? "status-on" : "status-off"}>{customer.alerts ? "On" : "Off"}</td>
                      <td>{customer.reason}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <h2>Stored bars</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>Timeframe</th>
                  <th>Bars</th>
                  <th>Latest</th>
                </tr>
              </thead>
              <tbody>
                {storedBars.length === 0 ? (
                  <tr>
                    <td colSpan={4}>No bars stored yet.</td>
                  </tr>
                ) : (
                  storedBars.map((row) => (
                    <tr key={`${row.symbol}-${row.timeframe}`}>
                      <td>{row.symbol}</td>
                      <td>{row.timeframe}</td>
                      <td>{row.count}</td>
                      <td>{formatUtc(row.latest)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <h2>Studies</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Surface</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.studies.map((study) => (
                  <tr key={study.id}>
                    <td>{study.displayName}</td>
                    <td>{study.surface}</td>
                    <td>{study.status === "not_ported" ? "Not ported" : study.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h2>Stripe events</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Received</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.events.length === 0 ? (
                  <tr>
                    <td colSpan={4}>No events yet.</td>
                  </tr>
                ) : (
                  snapshot.events.map((event) => (
                    <tr key={event.id}>
                      <td>{event.id}</td>
                      <td>{event.type}</td>
                      <td>{event.status}</td>
                      <td>{formatUtc(event.receivedAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </section>
  );
}

function formatUtc(value: Date | null): string {
  if (!value) return "—";
  return `${value.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}
