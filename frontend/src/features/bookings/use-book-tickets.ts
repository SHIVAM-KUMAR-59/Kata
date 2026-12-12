import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client.js';
import type { BookingRecord } from '../../api/types.js';
import { isStaleDataError, refreshBookingData } from './refresh-booking-data.js';

interface BookTicketsVariables {
  eventId: string;
  tickets: number;
}

export function useBookTickets() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ eventId, tickets }: BookTicketsVariables) =>
      api.post<{ booking: BookingRecord }>(`/events/${encodeURIComponent(eventId)}/book`, { tickets }),
    // Success: the dialog can close at once, so the lists refresh in the background.
    // Waiting here let the dialog flash a "Sold out" screen when the last seats were booked.
    onSuccess: () => {
      void refreshBookingData(queryClient);
    },
    // Stale data: wait for fresh data, so the dialog never reacts to numbers that are out of date.
    onError: (error) => (isStaleDataError(error) ? refreshBookingData(queryClient) : undefined),
  });
}
