import { CalendarDays, MapPin, Ticket, Users } from 'lucide-react';
import type { EventItem } from '../../api/types.js';
import { Button } from '../../components/ui/Button.js';
import { cx } from '../../lib/cx.js';
import { capitalize, formatEventDate, formatPrice } from '../../lib/format.js';
import { canBook, getEventStatus, type EventStatus } from './events-status.js';

interface EventCardProps {
  event: EventItem;
  /** Current time in ms (kept in the parent so every card updates together). */
  now: number;
  onBook: (event: EventItem) => void;
  /** Position in the list, used to stagger the entrance animation. */
  index?: number;
}

function seatsLabel(status: EventStatus, seats: number): string {
  if (status === 'started') return 'Event has started';
  if (seats <= 0) return 'No seats left';
  return `${seats} ${seats === 1 ? 'seat' : 'seats'} left`;
}

function buttonLabel(status: EventStatus): string {
  if (status === 'started') return 'Started';
  if (status === 'sold-out') return 'Sold out';
  return 'Book';
}

export function EventCard({ event, now, onBook, index = 0 }: EventCardProps) {
  const status = getEventStatus(event, now);
  const bookable = canBook(status);

  return (
    <article
      aria-label={event.name}
      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
      className={cx(
        'group flex h-full animate-fade-up flex-col rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl',
        'transition duration-200',
        bookable
          ? 'hover:-translate-y-1 hover:border-white/25 hover:bg-white/[0.07] hover:shadow-2xl hover:shadow-black/60'
          : 'opacity-60',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-xs font-medium text-neutral-300">
          {capitalize(event.category)}
        </span>
        {status === 'almost-full' && (
          <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-ink-950">Almost full</span>
        )}
      </div>

      <h3 className="mt-4 text-xl font-semibold tracking-tight">{event.name}</h3>

      <dl className="mt-4 space-y-2.5 text-sm text-neutral-400">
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
          <dt className="sr-only">Availability</dt>
          <Users className="h-4 w-4 shrink-0" aria-hidden />
          <dd>{seatsLabel(status, event.seatsAvailable)}</dd>
        </div>
      </dl>

      <div className="mt-auto flex items-end justify-between gap-3 pt-6">
        <div>
          <p className="text-2xl font-semibold tracking-tight">{formatPrice(event.price)}</p>
          {event.price > 0 && <p className="text-xs text-neutral-500">per ticket</p>}
        </div>
        <Button
          size="sm"
          disabled={!bookable}
          onClick={() => onBook(event)}
          icon={bookable ? <Ticket className="h-4 w-4" aria-hidden /> : undefined}
        >
          {buttonLabel(status)}
        </Button>
      </div>
    </article>
  );
}
