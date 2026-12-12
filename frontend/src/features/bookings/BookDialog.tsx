import { CalendarX, Ticket } from 'lucide-react';
import { useState } from 'react';
import { ApiError } from '../../api/client.js';
import type { EventItem } from '../../api/types.js';
import { Button } from '../../components/ui/Button.js';
import { Modal } from '../../components/ui/Modal.js';
import { useToast } from '../../components/toast/ToastContext.js';
import { getErrorMessage } from '../../lib/errors.js';
import { formatEventDate, formatPrice } from '../../lib/format.js';
import { canBook, getEventStatus, type EventStatus } from '../events/events-status.js';
import { calculateTotal, clampTickets, MAX_TICKETS_PER_BOOKING, maxTicketsFor } from './booking-rules.js';
import { TicketStepper } from './TicketStepper.js';
import { useBookTickets } from './use-book-tickets.js';

interface BookDialogProps {
  /** The event, as of the latest refresh of the list (the dashboard keeps this current). */
  event: EventItem;
  /** True when the latest refresh no longer contains the event (started, deleted or filtered out). */
  removed: boolean;
  /** Current time in ms. */
  now: number;
  onClose: () => void;
}

function unavailableCopy(removed: boolean, status: EventStatus) {
  if (removed) {
    return {
      title: 'No longer available',
      message: 'This event has started or been removed. Head back to the dashboard to see what is on.',
    };
  }
  if (status === 'started') {
    return { title: 'Event has started', message: 'Booking closed when the event began.' };
  }
  return { title: 'Sold out', message: 'Every seat has been taken. Check back later in case some are released.' };
}

export function BookDialog({ event, removed, now, onClose }: BookDialogProps) {
  const toast = useToast();
  const book = useBookTickets();
  const [chosen, setChosen] = useState(1);

  const status = getEventStatus(event, now);
  const bookable = !removed && canBook(status);
  const maxTickets = maxTicketsFor(event.seatsAvailable);
  // The choice is clamped on every render, so a refresh that lowers the seats lowers the selection too.
  const tickets = bookable ? clampTickets(chosen, event.seatsAvailable) : 1;
  const total = calculateTotal(event.price, tickets);
  const busy = book.isPending;

  async function confirm() {
    if (busy || !bookable) return;
    try {
      const { booking } = await book.mutateAsync({ eventId: event.id, tickets });
      toast.success(
        `Booked ${tickets} ${tickets === 1 ? 'ticket' : 'tickets'} for ${event.name}. Total ${formatPrice(booking.totalPrice)}.`,
      );
      onClose();
    } catch (error) {
      // A rejected token is already announced (and the user signed out) by the auth provider.
      if (!(error instanceof ApiError && error.status === 401)) toast.error(getErrorMessage(error));
    }
  }

  if (!bookable) {
    const { title, message } = unavailableCopy(removed, status);
    return (
      <Modal title="Book tickets" onClose={onClose}>
        <div className="flex flex-col items-center py-2 text-center">
          <div className="grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/5 text-neutral-300">
            <CalendarX className="h-6 w-6" aria-hidden />
          </div>
          <h3 className="mt-4 text-lg font-semibold">{title}</h3>
          <p className="mt-1.5 text-sm text-neutral-400">{message}</p>
          <Button className="mt-6" variant="secondary" fullWidth onClick={onClose}>
            Close
          </Button>
        </div>
      </Modal>
    );
  }

  const hint =
    maxTickets < MAX_TICKETS_PER_BOOKING
      ? `Only ${maxTickets} ${maxTickets === 1 ? 'seat' : 'seats'} left`
      : `Up to ${MAX_TICKETS_PER_BOOKING} per booking`;

  return (
    <Modal title="Book tickets" onClose={onClose} dismissible={!busy}>
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
        <p className="font-semibold">{event.name}</p>
        <p className="mt-1 text-sm text-neutral-400">{event.venue}</p>
        <p className="text-sm text-neutral-400">
          <time dateTime={event.startsAt}>{formatEventDate(event.startsAt)}</time>
        </p>
      </div>

      <div className="mt-6 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium">Tickets</p>
          <p className="text-xs text-neutral-500">{hint}</p>
        </div>
        <TicketStepper value={tickets} min={1} max={maxTickets} onChange={setChosen} disabled={busy} />
      </div>

      <dl className="mt-6 space-y-2 border-t border-white/10 pt-5 text-sm">
        <div className="flex items-center justify-between">
          <dt className="text-neutral-400">Price per ticket</dt>
          <dd>{formatPrice(event.price)}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="font-medium">Total</dt>
          <dd aria-live="polite" className="text-2xl font-semibold tracking-tight">
            {formatPrice(total)}
          </dd>
        </div>
      </dl>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button variant="secondary" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
        <Button loading={busy} onClick={() => void confirm()} icon={<Ticket className="h-4 w-4" aria-hidden />}>
          {busy ? 'Booking…' : 'Confirm booking'}
        </Button>
      </div>
    </Modal>
  );
}
