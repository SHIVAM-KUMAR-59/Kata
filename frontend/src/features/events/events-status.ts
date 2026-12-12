import type { EventItem } from '../../api/types.js';

export const LOW_SEATS_THRESHOLD = 10;

export type EventStatus = 'available' | 'almost-full' | 'sold-out' | 'started';

/** "Started" wins over "sold out", because a started event cannot be booked either way. */
export function getEventStatus(event: Pick<EventItem, 'startsAt' | 'seatsAvailable'>, now: number): EventStatus {
  if (new Date(event.startsAt).getTime() <= now) return 'started';
  if (event.seatsAvailable <= 0) return 'sold-out';
  if (event.seatsAvailable <= LOW_SEATS_THRESHOLD) return 'almost-full';
  return 'available';
}

export function canBook(status: EventStatus): boolean {
  return status === 'available' || status === 'almost-full';
}
