function BookingRowSkeleton() {
  return (
    <div aria-hidden className="animate-pulse rounded-3xl border border-white/10 bg-white/[0.03] p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-3">
          <div className="h-5 w-24 rounded-full bg-white/10" />
          <div className="h-6 w-56 rounded-lg bg-white/10" />
          <div className="h-4 w-40 rounded bg-white/[0.07]" />
          <div className="h-4 w-48 rounded bg-white/[0.07]" />
        </div>
        <div className="space-y-3 sm:text-right">
          <div className="h-8 w-28 rounded-lg bg-white/10 sm:ml-auto" />
          <div className="h-9 w-36 rounded-xl bg-white/10 sm:ml-auto" />
        </div>
      </div>
    </div>
  );
}

export function BookingsSkeleton() {
  return (
    <div role="status" aria-label="Loading bookings" className="space-y-4">
      <span className="sr-only">Loading bookings…</span>
      {Array.from({ length: 3 }, (_, index) => (
        <BookingRowSkeleton key={index} />
      ))}
    </div>
  );
}
