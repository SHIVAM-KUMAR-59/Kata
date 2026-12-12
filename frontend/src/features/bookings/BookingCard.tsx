import { CalendarDays, MapPin, Ticket, X } from 'lucide-react';
import type { BookingSummary } from '../../api/types.js';
import { Button } from '../../components/ui/Button.js';
import { cx } from '../../lib/cx.js';
import { capitalize, formatDateTime, formatEventDate, formatPrice } from '../../lib/format.js';
import { canCancelBooking, getBookingDisplayStatus, type BookingDisplayStatus } from './booking-status.js';

const STATUS_BADGE: Record<BookingDisplayStatus, { label: string; className: string }> = {
  confirmed: { label: 'Confirmed', className: 'bg-white text-ink-950' },
  cancelled: { label: 'Cancelled', className: 'border border-white/15 text-neutral-400' },
  past: { label: 'Past event', className: 'border border-white/15 text-neutral-300' },
};

interface BookingCardProps {
  booking: BookingSummary;
  /** Current time in ms (kept in the parent so every card updates together). */
  now: number;
  onCancel: (booking: BookingSummary) => void;
  /** Position in the list, used to stagger the entrance animation. */
  index?: number;
}

export function BookingCard({ booking, now, onCancel, index = 0 }: BookingCardProps) {
  const { event, tickets } = booking;
  const status = getBookingDisplayStatus(booking, now);
  const badge = STATUS_BADGE[status];
  const cancellable = canCancelBooking(booking, now);

  return (
    <article
      aria-label={event.name}
      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
      className={cx(
        'animate-fade-up rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl transition duration-200 sm:p-6',
        status === 'confirmed' ? 'hover:border-white/25 hover:bg-white/[0.07]' : 'opacity-70',
      )}
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cx('rounded-full px-2.5 py-0.5 text-xs font-semibold', badge.className)}>{badge.label}</span>
            <span className="text-xs text-neutral-500">{capitalize(event.category)}</span>
          </div>

          <h3 className="mt-3 text-xl font-semibold tracking-tight">{event.name}</h3>

          <dl className="mt-3 space-y-2 text-sm text-neutral-400">
            <div className="flex items-center gap-2.5">
              <dt className="sr-only">Venue</dt>
              <MapPin className="h-4 w-4 shrink-0" aria-hidden />
              <dd>{event.venue}</dd>
            </div>
            <div className="flex items-center gap-2.5">
              <dt className="sr-only">Date</dt>
              <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
              <dd>
                <time dateTime={event.startsAt}>{formatEventDate(event.startsAt)}</time>
              </dd>
            </div>
            <div className="flex items-center gap-2.5">
              <dt className="sr-only">Tickets</dt>
              <Ticket className="h-4 w-4 shrink-0" aria-hidden />
              <dd>{`${tickets} ${tickets === 1 ? 'ticket' : 'tickets'}`}</dd>
            </div>
          </dl>

          <p className="mt-3 text-xs text-neutral-500">Booked {formatDateTime(booking.bookedAt)}</p>
        </div>

        <div className="flex items-end justify-between gap-4 sm:flex-col sm:items-end sm:justify-center">
          <div className="sm:text-right">
            <p className="text-xs text-neutral-500">{status === 'cancelled' ? 'Was' : 'Total paid'}</p>
            <p
              className={cx(
                'text-2xl font-semibold tracking-tight',
                status === 'cancelled' && 'text-neutral-500 line-through',
              )}
            >
              {formatPrice(booking.totalPrice)}
            </p>
          </div>
          {cancellable && (
            <Button variant="danger" size="sm" onClick={() => onCancel(booking)} icon={<X className="h-4 w-4" aria-hidden />}>
              Cancel booking
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
