import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, ApiError } from '../../api/client.js';
import type { EventItem } from '../../api/types.js';
import { buildEventsPath, normalizeFilters, type EventFilters } from './events-filter.js';

/** Prefix shared by every events query, so one call can invalidate them all. */
export const EVENTS_QUERY_KEY = ['events'] as const;

async function fetchEvents(path: string): Promise<EventItem[]> {
  const data = await api.get<{ events?: unknown } | undefined>(path);
  if (!Array.isArray(data?.events)) {
    throw new ApiError(500, 'The server sent an unexpected response.');
  }
  return data.events as EventItem[];
}

/**
 * Upcoming events matching `filters`, soonest first.
 * While a new search loads, the previous results stay available as placeholder data.
 */
export function useEvents(filters: EventFilters, enabled = true) {
  const normalized = normalizeFilters(filters);
  return useQuery({
    queryKey: [...EVENTS_QUERY_KEY, normalized],
    queryFn: () => fetchEvents(buildEventsPath(normalized)),
    enabled,
    placeholderData: keepPreviousData,
  });
}
