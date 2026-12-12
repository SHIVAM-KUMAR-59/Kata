import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../../api/client.js';
import type { BookingRecord } from '../../api/types.js';
import { EVENTS_QUERY_KEY } from '../events/use-events.js';

/** Prefix for the My Bookings queries (next step), so a new booking refreshes them. */
export const BOOKINGS_QUERY_KEY = ['bookings'] as const;

interface BookTicketsVariables {
  eventId: string;
  tickets: number;
}

/** True when a failure means the event data on screen is out of date (seats taken, started, deleted). */
function dataIsStale(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 400 || error.status === 404 || error.status === 409);
}

export function useBookTickets() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ eventId, tickets }: BookTicketsVariables) =>
      api.post<{ booking: BookingRecord }>(`/events/${encodeURIComponent(eventId)}/book`, { tickets }),
    // Waits for fresh data, so nothing stale is visible by the time the dialog reacts.
    onSettled: async (_data, error) => {
      if (error && !dataIsStale(error)) return; // network or auth errors change nothing on the server
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: BOOKINGS_QUERY_KEY }),
      ]);
    },
  });
}
