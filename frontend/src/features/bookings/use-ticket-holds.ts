import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../../api/client.js';
import type { TicketHoldRecord } from '../../api/types.js';
import { refreshTicketHoldData } from './refresh-booking-data.js';

export const TICKET_HOLDS_QUERY_KEY = ['ticket-holds'] as const;

async function fetchTicketHolds(): Promise<TicketHoldRecord[]> {
  const data = await api.get<{ holds?: unknown }>('/bookings/holds');
  if (!Array.isArray(data?.holds)) throw new ApiError(500, 'The server sent an unexpected response.');
  return data.holds as TicketHoldRecord[];
}

export function useTicketHolds() {
  return useQuery({ queryKey: TICKET_HOLDS_QUERY_KEY, queryFn: fetchTicketHolds });
}

export function useHoldTickets() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, tickets }: { eventId: string; tickets: number }) =>
      api.post<{ hold: TicketHoldRecord }>(`/events/${encodeURIComponent(eventId)}/hold`, { tickets }),
    onSuccess: () => void refreshTicketHoldData(queryClient),
    onError: (error) => (error instanceof ApiError && [400, 404, 409].includes(error.status) ? refreshTicketHoldData(queryClient) : undefined),
  });
}

export function useReleaseTicketHold() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (holdId: string) => api.post<{ hold: TicketHoldRecord }>(`/bookings/holds/${encodeURIComponent(holdId)}/release`),
    onSuccess: () => void refreshTicketHoldData(queryClient),
    onError: (error) => (error instanceof ApiError && [400, 404, 409].includes(error.status) ? refreshTicketHoldData(queryClient) : undefined),
  });
}

export function useBookHeldTickets() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (holdId: string) => api.post<{ booking: import('../../api/types.js').BookingRecord }>(`/bookings/holds/${encodeURIComponent(holdId)}/book`),
    onSuccess: () => void refreshTicketHoldData(queryClient),
    onError: (error) => (error instanceof ApiError && [400, 404, 409].includes(error.status) ? refreshTicketHoldData(queryClient) : undefined),
  });
}
