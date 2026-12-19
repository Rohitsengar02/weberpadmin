// Begin the report while the admin route is downloading. Consume this response
// once, in this tab, without persisting financial records in browser storage.
let pending: Promise<Response | null> | undefined;

export function startDashboardRequest() {
  const request = fetch("/api/reports", { cache: "no-store" }).catch(() => null);
  pending = request;
  setTimeout(() => {
    if (pending === request) pending = undefined;
  }, 5000);
}

export async function getDashboardReport(refresh: boolean) {
  const request = pending;
  pending = undefined;
  if (!refresh && request) {
    const response = await request;
    if (response?.ok) return response;
  }
  return fetch(refresh ? "/api/reports?refresh=true" : "/api/reports", { cache: "no-store" });
}
