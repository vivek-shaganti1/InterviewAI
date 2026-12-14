// Shown instantly while an enterprise page's server data loads, so a sidebar
// click responds at once instead of waiting for the full render.
export default function Loading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <div className="h-7 w-64 rounded-lg bg-brand-fg/10" />
        <div className="h-4 w-96 max-w-full rounded bg-brand-fg/5" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 rounded-2xl border border-brand-fg/5 bg-brand-fg/[0.03]" />
        ))}
      </div>
      <div className="h-72 rounded-2xl border border-brand-fg/5 bg-brand-fg/[0.03]" />
    </div>
  );
}
