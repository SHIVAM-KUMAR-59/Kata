import { RefreshCw, Ticket } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BookingSummary } from '../api/types.js';
import { EmptyState } from '../components/feedback/EmptyState.js';
import { ErrorScreen } from '../components/feedback/ErrorScreen.js';
import { useToast } from '../components/toast/ToastContext.js';
import { ButtonLink } from '../components/ui/Button-link.js';
import { Button } from '../components/ui/Button.js';
import { BookingCard } from '../features/bookings/BookingCard.js';
import { BookingsSkeleton } from '../features/bookings/BookingsSkeletion.js';
import { CancelBookingDialog } from '../features/bookings/CancelBookingDialog.js';
import { useBookings } from '../features/bookings/use-bookings.js';
import { useNow } from '../hooks/use-now.js';
import { getErrorMessage } from '../lib/errors.js';
import { useDocumentTitle } from '../hooks/use-document-title.js';
import { TicketHoldsPanel } from '../features/bookings/TicketHoldsPanel.js';

export function BookingsPage() {
  useDocumentTitle('My bookings');
  const toast = useToast();
  const now = useNow();
  const { data, error, isError, isFetching, isRefetchError, errorUpdatedAt, refetch } = useBookings();
  const [selected, setSelected] = useState<BookingSummary | null>(null);
  // The booking being cancelled as of the latest refresh. Missing means it no longer exists.
  const liveSelected = selected ? data?.find((booking) => booking.id === selected.id) : undefined;

  // A failed refresh must not hide the bookings already on screen, so it is reported as a toast.
  useEffect(() => {
    if (isRefetchError) toast.error(`Could not refresh bookings. ${getErrorMessage(error)}`);
  }, [isRefetchError, errorUpdatedAt, error, toast]);

  let content;
  if (data) {
    content =
      data.length === 0 ? (
        <EmptyState
          icon={<Ticket className="h-6 w-6" aria-hidden />}
          title="No bookings yet"
          message="When you book an event it will show up here."
          action={<ButtonLink to="/">Browse events</ButtonLink>}
        />
      ) : (
        <ul className="space-y-4">
          {data.map((booking, index) => (
            <li key={booking.id}>
              <BookingCard booking={booking} now={now} index={index} onCancel={setSelected} />
            </li>
          ))}
        </ul>
      );
  } else if (isError) {
    content = (
      <ErrorScreen
        title="Could not load bookings"
        message={getErrorMessage(error)}
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    );
  } else {
    content = <BookingsSkeleton />;
  }

  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="flex animate-fade-up items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-neutral-400">Your tickets</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">My bookings</h1>
          {data && data.length > 0 && (
            <p className="mt-2 text-sm text-neutral-500">{`${data.length} ${data.length === 1 ? 'booking' : 'bookings'}`}</p>
          )}
        </div>
        {data && (
          <Button
            variant="secondary"
            size="sm"
            loading={isFetching}
            onClick={() => void refetch()}
            icon={<RefreshCw className="h-4 w-4" aria-hidden />}
          >
            Refresh
          </Button>
        )}
      </header>

      <div className="mt-8">
        {data && <TicketHoldsPanel />}
        {content}
      </div>

      {selected && (
        <CancelBookingDialog
          key={selected.id}
          booking={liveSelected ?? selected}
          removed={data !== undefined && liveSelected === undefined}
          now={now}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  );
}
