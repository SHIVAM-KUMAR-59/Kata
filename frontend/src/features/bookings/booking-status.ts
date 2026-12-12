import type { BookingSummary } from '../../api/types.js';

export type BookingDisplayStatus = 'confirmed' | 'cancelled' | 'past';

type StatusInput = Pick<BookingSummary, 'status' | 'canCancel'> & { event: Pick<BookingSummary['event'], 'startsAt'> };

function eventHasStarted(booking: StatusInput, now: number): boolean {
  return new Date(booking.event.startsAt).getTime() <= now;
}

/** What the badge shows. A cancelled booking stays cancelled, whatever the event's date. */
export function getBookingDisplayStatus(booking: StatusInput, now: number): BookingDisplayStatus {
  if (booking.status === 'CANCELLED') return 'cancelled';
  return eventHasStarted(booking, now) ? 'past' : 'confirmed';
}

/**
 * The server decides (`canCancel`). The clock can only take that permission away: once the start
 * time passes while the page is open, the button disappears without waiting for a refresh.
 */
export function canCancelBooking(booking: StatusInput, now: number): boolean {
  return booking.status === 'CONFIRMED' && booking.canCancel && !eventHasStarted(booking, now);
}
