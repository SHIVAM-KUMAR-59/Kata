import type { EventItem } from '../api/types.js';
import { makeEvent } from './factories.js';
import { jsonResponse, mockFetch } from './fetch-mock.js';

export interface EventsState {
  events: EventItem[];
}

type Body = Record<string, unknown>;
type Reply = Response | Promise<Response>;

interface Handlers {
  create?: (body: Body) => Reply;
  update?: (id: string, body: Body) => Reply;
  remove?: (id: string) => Reply;
  addSeats?: (id: string, seats: number) => Reply;
}

/**
 * Fake events API backed by `state`. By default every call behaves like the real API
 * (so a refreshed list shows the change). Pass a handler to force a specific response.
 */
export function serveEvents(state: EventsState, handlers: Handlers = {}) {
  return mockFetch((url, init) => {
    const { pathname } = new URL(url);
    const method = init.method ?? 'GET';
    const body: Body = typeof init.body === 'string' ? (JSON.parse(init.body) as Body) : {};
    const match = /\/events\/([^/]+?)(\/add-seats)?$/.exec(pathname);
    const id = match?.[1] ?? '';
    const find = () => state.events.find((event) => event.id === id);

    if (method === 'POST' && match?.[2]) {
      const seats = Number(body['seats']);
      if (handlers.addSeats) return handlers.addSeats(id, seats);
      state.events = state.events.map((event) =>
        event.id === id ? { ...event, seatsAvailable: event.seatsAvailable + seats } : event,
      );
      return jsonResponse({ event: find() });
    }
    if (method === 'POST') {
      if (handlers.create) return handlers.create(body);
      const event = makeEvent({ ...(body as Partial<EventItem>), id: 'new-1' });
      state.events = [...state.events, event];
      return jsonResponse({ event }, 201);
    }
    if (method === 'PUT') {
      if (handlers.update) return handlers.update(id, body);
      state.events = state.events.map((event) => (event.id === id ? { ...event, ...(body as Partial<EventItem>) } : event));
      return jsonResponse({ event: find() });
    }
    if (method === 'DELETE') {
      if (handlers.remove) return handlers.remove(id);
      state.events = state.events.filter((event) => event.id !== id);
      return jsonResponse(null, 204);
    }
    return jsonResponse({ events: state.events });
  });
}
