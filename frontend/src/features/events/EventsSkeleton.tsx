function EventCardSkeleton() {
  return (
    <div aria-hidden className="animate-pulse rounded-3xl border border-white/10 bg-white/[0.03] p-5">
      <div className="h-5 w-20 rounded-full bg-white/10" />
      <div className="mt-5 h-6 w-3/4 rounded-lg bg-white/10" />
      <div className="mt-5 space-y-3">
        <div className="h-4 w-1/2 rounded bg-white/[0.07]" />
        <div className="h-4 w-2/3 rounded bg-white/[0.07]" />
        <div className="h-4 w-1/3 rounded bg-white/[0.07]" />
      </div>
      <div className="mt-8 flex items-end justify-between">
        <div className="h-8 w-24 rounded-lg bg-white/10" />
        <div className="h-9 w-20 rounded-xl bg-white/10" />
      </div>
    </div>
  );
}

export function EventsSkeleton() {
  return (
    <div role="status" aria-label="Loading events" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <span className="sr-only">Loading events…</span>
      {Array.from({ length: 6 }, (_, index) => (
        <EventCardSkeleton key={index} />
      ))}
    </div>
  );
}
