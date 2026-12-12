import type { EventItem } from '../api/types.js';

export const DAY = 86_400_000;

export function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'e1',
    code: 'ROCK-1',
    name: 'Rock Night',
    venue: 'City Arena',
    category: 'concert',
    startsAt: new Date(Date.now() + 7 * DAY).toISOString(),
    price: 1499.5,
    seatsAvailable: 120,
    ...overrides,
  };
}
