import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from '../../api/client.js';
import type { BookingSummary } from '../../api/types.js';

export const BOOKINGS_QUERY_KEY = ['bookings'] as const;

async function fetchBookings(): Promise<BookingSummary[]> {
  const data = await api.get<{ bookings?: unknown } | undefined>('/bookings/me');
  if (!Array.isArray(data?.bookings)) {
    throw new ApiError(500, 'The server sent an unexpected response.');
  }
  return data.bookings as BookingSummary[];
}

/** The signed-in user's bookings, newest first. */
export function useBookings() {
  return useQuery({ queryKey: BOOKINGS_QUERY_KEY, queryFn: fetchBookings });
}
