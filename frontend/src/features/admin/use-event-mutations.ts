import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../../api/client.js';
import type { EventItem } from '../../api/types.js';
import { refreshBookingData } from '../bookings/refresh-booking-data.js';
import { EVENTS_QUERY_KEY } from '../events/use-events.js';
import type { CreateEventPayload, EventPayload } from './event-form.js';

interface EventResponse {
  event: EventItem;
}

const refreshEvents = (queryClient: QueryClient) => queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY });
const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404;

// Success: the dialog closes at once, so lists refresh in the background.
// "Not found": wait for fresh data, so the dialog can tell the user the event is gone.

export function useCreateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateEventPayload) => api.post<EventResponse>('/events', payload),
    onSuccess: () => {
      void refreshEvents(queryClient);
    },
  });
}

export function useUpdateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: Partial<EventPayload> }) =>
      api.put<EventResponse>(`/events/${encodeURIComponent(id)}`, changes),
    // Names and venues also appear on bookings, so those lists refresh too.
    onSuccess: () => {
      void refreshBookingData(queryClient);
    },
    onError: (error) => (isNotFound(error) ? refreshEvents(queryClient) : undefined),
  });
}

export function useDeleteEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/events/${encodeURIComponent(id)}`),
    onSuccess: () => {
      void refreshEvents(queryClient);
    },
    onError: (error) => (isNotFound(error) ? refreshEvents(queryClient) : undefined),
  });
}

export function useAddSeats() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) =>
      api.post<EventResponse>(`/events/${encodeURIComponent(id)}/add-seats`, { seats }),
    onSuccess: () => {
      void refreshEvents(queryClient);
    },
    onError: (error) => (isNotFound(error) ? refreshEvents(queryClient) : undefined),
  });
}
