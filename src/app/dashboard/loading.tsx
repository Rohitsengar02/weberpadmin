export default function LoadingDashboardPage() {
  return (
    <div role="status" aria-busy="true" className="space-y-6 p-6">
      <span className="sr-only">Loading dashboard page</span>
      <div aria-hidden="true" className="space-y-6 motion-safe:animate-pulse">
        <div className="h-8 w-48 rounded bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map(key => <div key={key} className="h-24 rounded-xl bg-slate-100" />)}
        </div>
        <div className="h-64 rounded-xl bg-slate-100" />
      </div>
    </div>
  );
}
