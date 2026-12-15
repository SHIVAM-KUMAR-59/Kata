import { Ticket } from 'lucide-react';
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
import { DialogNotice } from '../../components/feedback/DialogNotice.js';
import { useBookHeldTickets, useHoldTickets, useReleaseTicketHold, useTicketHolds } from './use-ticket-holds.js';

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
  const hold = useHoldTickets();
  const bookHeld = useBookHeldTickets();
  const releaseHold = useReleaseTicketHold();
  const holds = useTicketHolds();
  const [chosen, setChosen] = useState(1);

  const status = getEventStatus(event, now);
  const bookable = !removed && canBook(status);
  const maxTickets = maxTicketsFor(event.seatsAvailable);
  // The choice is clamped on every render, so a refresh that lowers the seats lowers the selection too.
  const tickets = bookable ? clampTickets(chosen, event.seatsAvailable) : 1;
  const total = calculateTotal(event.price, tickets);
  const busy = book.isPending || hold.isPending || bookHeld.isPending || releaseHold.isPending;
  const eventHolds = holds.data?.filter((ticketHold) => ticketHold.eventId === event.id) ?? [];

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

  async function placeHold() {
    if (busy || !bookable) return;
    try {
      await hold.mutateAsync({ eventId: event.id, tickets });
      toast.success(`Held ${tickets} ${tickets === 1 ? 'ticket' : 'tickets'} for ${event.name} for 10 minutes.`);
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) toast.error(getErrorMessage(error));
    }
  }

  async function bookHold(holdId: string, holdTickets: number) {
    if (busy) return;
    try {
      const { booking } = await bookHeld.mutateAsync(holdId);
      toast.success(
        `Booked ${holdTickets} ${holdTickets === 1 ? 'ticket' : 'tickets'} for ${event.name}. Total ${formatPrice(booking.totalPrice)}.`,
      );
      onClose();
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) toast.error(getErrorMessage(error));
    }
  }

  async function release(holdId: string) {
    if (busy) return;
    try {
      await releaseHold.mutateAsync(holdId);
      toast.success('Your held seats are available again.');
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) toast.error(getErrorMessage(error));
    }
  }

  if (!bookable) {
    const { title, message } = unavailableCopy(removed, status);
    return (
      <Modal title="Book tickets" onClose={onClose}>
        <DialogNotice title={title} message={message} onClose={onClose} />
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

      {eventHolds.map((ticketHold) => (
        <div key={ticketHold.id} className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] p-4">
          <p className="text-sm font-medium">
            {ticketHold.tickets} {ticketHold.tickets === 1 ? 'ticket' : 'tickets'} held
          </p>
          <p className="mt-1 text-xs text-neutral-400">
            Expires {new Date(ticketHold.expiresAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button disabled={busy} onClick={() => void bookHold(ticketHold.id, ticketHold.tickets)}>
              Book held tickets
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => void release(ticketHold.id)}>
              Release hold
            </Button>
          </div>
        </div>
      ))}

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

      <div className="mt-6 grid grid-cols-3 gap-3">
        <Button variant="secondary" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
        <Button variant="secondary" loading={hold.isPending} disabled={busy} onClick={() => void placeHold()}>
          {hold.isPending ? 'Holding…' : 'Hold tickets'}
        </Button>
        <Button loading={busy} onClick={() => void confirm()} icon={<Ticket className="h-4 w-4" aria-hidden />}>
          {busy ? 'Booking…' : 'Confirm booking'}
        </Button>
      </div>
    </Modal>
  );
}
