function RowSkeleton() {
  return (
    <div aria-hidden className="animate-pulse rounded-3xl border border-white/10 bg-white/[0.03] p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3">
          <div className="h-5 w-28 rounded-full bg-white/10" />
          <div className="h-6 w-60 rounded-lg bg-white/10" />
          <div className="h-4 w-48 rounded bg-white/[0.07]" />
          <div className="h-4 w-40 rounded bg-white/[0.07]" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-16 rounded-xl bg-white/10" />
          <div className="h-9 w-24 rounded-xl bg-white/10" />
          <div className="h-9 w-20 rounded-xl bg-white/10" />
        </div>
      </div>
    </div>
  );
}

export function AdminEventsSkeleton() {
  return (
    <div role="status" aria-label="Loading events" className="space-y-4">
      <span className="sr-only">Loading events…</span>
      {Array.from({ length: 3 }, (_, index) => (
        <RowSkeleton key={index} />
      ))}
    </div>
  );
}
