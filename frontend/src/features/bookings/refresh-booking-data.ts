import type { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../../api/client.js';
import { EVENTS_QUERY_KEY } from '../events/use-events.js';
import { BOOKINGS_QUERY_KEY } from './use-bookings.js';

/** Seats and bookings change together, so both lists are refreshed together. */
export function refreshBookingData(queryClient: QueryClient): Promise<unknown> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: BOOKINGS_QUERY_KEY }),
  ]);
}

export function refreshTicketHoldData(queryClient: QueryClient): Promise<unknown> {
  return Promise.all([refreshBookingData(queryClient), queryClient.invalidateQueries({ queryKey: ['ticket-holds'] })]);
}

/** 400, 404 and 409 mean what is on screen is out of date (seats taken, event started, booking gone). */
export function isStaleDataError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 400 || error.status === 404 || error.status === 409);
}
