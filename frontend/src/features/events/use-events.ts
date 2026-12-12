import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from '../../api/client.js';
import type { EventItem } from '../../api/types.js';

export const eventsQueryKey = ['events'] as const;

async function fetchEvents(): Promise<EventItem[]> {
  const data = await api.get<{ events?: unknown } | undefined>('/events');
  if (!Array.isArray(data?.events)) {
    throw new ApiError(500, 'The server sent an unexpected response.');
  }
  return data.events as EventItem[];
}

/** Upcoming events, soonest first. */
export function useEvents() {
  return useQuery({ queryKey: eventsQueryKey, queryFn: fetchEvents });
}
