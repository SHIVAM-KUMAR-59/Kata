import { CalendarDays, MapPin, Pencil, Plus, Trash2, Users, Wallet } from 'lucide-react';
import type { EventItem } from '../../api/types.js';
import { Button } from '../../components/ui/Button.js';
import { cx } from '../../lib/cx.js';
import { capitalize, formatEventDate, formatPrice } from '../../lib/format.js';
import { getEventStatus, type EventStatus } from '../events/events-status.js';

const STATUS_BADGE: Partial<Record<EventStatus, { label: string; className: string }>> = {
  'almost-full': { label: 'Almost full', className: 'bg-white text-ink-950' },
  'sold-out': { label: 'Sold out', className: 'border border-white/15 text-neutral-300' },
  started: { label: 'Started', className: 'border border-white/15 text-neutral-300' },
};

interface AdminEventRowProps {
  event: EventItem;
  /** Current time in ms (kept in the parent so every row updates together). */
  now: number;
  onEdit: (event: EventItem) => void;
  onAddSeats: (event: EventItem) => void;
  onDelete: (event: EventItem) => void;
  /** Position in the list, used to stagger the entrance animation. */
  index?: number;
}

export function AdminEventRow({ event, now, onEdit, onAddSeats, onDelete, index = 0 }: AdminEventRowProps) {
  const badge = STATUS_BADGE[getEventStatus(event, now)];

  return (
    <article
      aria-label={event.name}
      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
      className="animate-fade-up rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl transition duration-200 hover:border-white/20 hover:bg-white/[0.06] sm:p-6"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs text-neutral-200">{event.code}</span>
            <span className="text-xs text-neutral-500">{capitalize(event.category)}</span>
            {badge && <span className={cx('rounded-full px-2.5 py-0.5 text-xs font-semibold', badge.className)}>{badge.label}</span>}
          </div>

          <h3 className="mt-3 text-xl font-semibold tracking-tight">{event.name}</h3>

          <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm text-neutral-400 sm:grid-cols-2">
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
              <dt className="sr-only">Seats</dt>
              <Users className="h-4 w-4 shrink-0" aria-hidden />
              <dd>{`${event.seatsAvailable} ${event.seatsAvailable === 1 ? 'seat' : 'seats'}`}</dd>
            </div>
            <div className="flex items-center gap-2.5">
              <dt className="sr-only">Price</dt>
              <Wallet className="h-4 w-4 shrink-0" aria-hidden />
              <dd>{formatPrice(event.price)}</dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => onEdit(event)} icon={<Pencil className="h-4 w-4" aria-hidden />}>
            Edit
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onAddSeats(event)} icon={<Plus className="h-4 w-4" aria-hidden />}>
            Add seats
          </Button>
          <Button variant="danger" size="sm" onClick={() => onDelete(event)} icon={<Trash2 className="h-4 w-4" aria-hidden />}>
            Delete
          </Button>
        </div>
      </div>
    </article>
  );
}
