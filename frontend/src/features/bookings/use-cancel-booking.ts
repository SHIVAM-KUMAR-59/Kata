import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client.js';
import type { BookingRecord } from '../../api/types.js';
import { isStaleDataError, refreshBookingData } from './refresh-booking-data.js';

export function useCancelBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (bookingId: string) =>
      api.post<{ booking: BookingRecord }>(`/bookings/${encodeURIComponent(bookingId)}/cancel`),
    // Returned seats also show up on the events dashboard, so both lists refresh.
    onSuccess: () => {
      void refreshBookingData(queryClient);
    },
    onError: (error) => (isStaleDataError(error) ? refreshBookingData(queryClient) : undefined),
  });
}
