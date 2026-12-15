import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { BookingSummary, EventSummary, TicketHoldRecord } from '../api/types.js';
import { jsonResponse, mockFetch, requestsTo } from '../test/fetch-mock.js';
import { renderApp, signIn } from '../test/render-app.js';

const DAY = 86_400_000;

type BookingOverrides = Partial<Omit<BookingSummary, 'event'>> & { event?: Partial<EventSummary> };

function makeBooking({ event, ...overrides }: BookingOverrides = {}): BookingSummary {
  return {
    id: 'b1',
    userId: 'user-1',
    eventId: 'e1',
    tickets: 2,
    totalPrice: 2999,
    status: 'CONFIRMED',
    bookedAt: new Date(Date.now() - DAY).toISOString(),
    cancelledAt: null,
    canCancel: true,
    ...overrides,
    event: {
      id: 'e1',
      code: 'ROCK-1',
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'concert',
      startsAt: new Date(Date.now() + 7 * DAY).toISOString(),
      ...event,
    },
  };
}

interface ServerState {
  bookings: BookingSummary[];
  holds?: TicketHoldRecord[];
}

/**
 * Serves the bookings list from `state`. Cancellations go to `onCancel`, which by default
 * succeeds and marks the booking cancelled, so the refreshed list shows it.
 */
function serve(state: ServerState, onCancel?: () => Response | Promise<Response>) {
  return mockFetch((url, init) => {
    const { pathname } = new URL(url);
    if (pathname.endsWith('/bookings/holds')) return jsonResponse({ holds: state.holds ?? [] });
    const holdAction = /\/bookings\/holds\/([^/]+)\/(book|release)$/.exec(pathname);
    if (init.method === 'POST' && holdAction) {
      const hold = state.holds?.find((item) => item.id === holdAction[1]);
      state.holds = (state.holds ?? []).filter((item) => item.id !== holdAction[1]);
      if (holdAction[2] === 'book') return jsonResponse({ booking: makeBooking({ tickets: hold?.tickets ?? 1 }) }, 201);
      return jsonResponse({ hold });
    }
    const cancelMatch = /\/bookings\/([^/]+)\/cancel$/.exec(pathname);
    if (init.method === 'POST' && cancelMatch) {
      if (onCancel) return onCancel();
      const id = cancelMatch[1] ?? '';
      state.bookings = state.bookings.map((booking) =>
        booking.id === id
          ? { ...booking, status: 'CANCELLED', canCancel: false, cancelledAt: new Date().toISOString() }
          : booking,
      );
      return jsonResponse({ booking: state.bookings.find((booking) => booking.id === id) });
    }
    return jsonResponse({ bookings: state.bookings });
  });
}

type User = ReturnType<typeof renderApp>['user'];

const card = (name: string) => screen.findByRole('article', { name });

async function openCancel(user: User, name = 'Rock Night') {
  const article = await card(name);
  await user.click(within(article).getByRole('button', { name: 'Cancel booking' }));
  return screen.findByRole('dialog', { name: 'Cancel booking' });
}

beforeEach(() => signIn());

describe('MyBookingsPage', () => {
  it('shows active held tickets on the bookings page with book and release controls', async () => {
    serve({
      bookings: [],
      holds: [
        {
          id: 'h1',
          userId: 'user-1',
          eventId: 'e1',
          tickets: 3,
          expiresAt: new Date(Date.now() + 600_000).toISOString(),
          createdAt: new Date().toISOString(),
          event: {
            id: 'e1',
            code: 'ROCK-1',
            name: 'Rock Night',
            venue: 'City Arena',
            category: 'concert',
            startsAt: new Date(Date.now() + 7 * DAY).toISOString(),
          },
        },
      ],
    });
    renderApp('/bookings');

    expect(await screen.findByText('3 tickets on hold')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Book held tickets' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Release hold' })).toBeEnabled();
  });

  it('lists a booking with its details', async () => {
    serve({ bookings: [makeBooking()] });
    renderApp('/bookings');

    expect(await screen.findByRole('heading', { name: 'My bookings' })).toBeInTheDocument();
    const article = within(await card('Rock Night'));
    expect(article.getByText('City Arena')).toBeInTheDocument();
    expect(article.getByText('2 tickets')).toBeInTheDocument();
    expect(article.getByText(/₹\s?2,999/)).toBeInTheDocument();
    expect(article.getByText('Confirmed')).toBeInTheDocument();
    expect(article.getByText(/^Booked /)).toBeInTheDocument();
    expect(screen.getByText('1 booking')).toBeInTheDocument();
  });

  it('shows a loading skeleton, then the bookings', async () => {
    let release!: (response: Response) => void;
    mockFetch(
      (url) => url.endsWith('/bookings/holds')
        ? jsonResponse({ holds: [] })
        : new Promise<Response>((resolve) => {
            release = resolve;
          }),
    );
    renderApp('/bookings');

    expect(screen.getByRole('status', { name: /loading bookings/i })).toBeInTheDocument();
    await waitFor(() => expect(release).toBeTypeOf('function'));

    release(jsonResponse({ bookings: [makeBooking()] }));

    expect(await card('Rock Night')).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: /loading bookings/i })).not.toBeInTheDocument();
  });

  it('keeps the order the server sends (newest first)', async () => {
    serve({
      bookings: [
        makeBooking({ id: 'b2', eventId: 'e2', event: { id: 'e2', name: 'Jazz Evening' } }),
        makeBooking({ id: 'b1' }),
      ],
    });
    renderApp('/bookings');
    await card('Rock Night');

    expect(screen.getAllByRole('article').map((article) => article.getAttribute('aria-label'))).toEqual([
      'Jazz Evening',
      'Rock Night',
    ]);
  });

  it('offers Cancel only on bookings that can still be cancelled', async () => {
    serve({
      bookings: [
        makeBooking({ id: 'b1' }),
        makeBooking({
          id: 'b2',
          eventId: 'e2',
          status: 'CANCELLED',
          canCancel: false,
          event: { id: 'e2', name: 'Jazz Evening' },
        }),
        makeBooking({
          id: 'b3',
          eventId: 'e3',
          canCancel: false,
          event: { id: 'e3', name: 'Comedy Hour', startsAt: new Date(Date.now() - DAY).toISOString() },
        }),
      ],
    });
    renderApp('/bookings');

    const active = within(await card('Rock Night'));
    const cancelled = within(await card('Jazz Evening'));
    const past = within(await card('Comedy Hour'));

    expect(active.getByText('Confirmed')).toBeInTheDocument();
    expect(active.getByRole('button', { name: 'Cancel booking' })).toBeEnabled();
    expect(cancelled.getByText('Cancelled')).toBeInTheDocument();
    expect(cancelled.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
    expect(past.getByText('Past event')).toBeInTheDocument();
    expect(past.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
  });

  it('stops offering Cancel once the start time has passed, even if the server said yes', async () => {
    serve({
      bookings: [makeBooking({ canCancel: true, event: { startsAt: new Date(Date.now() - 1000).toISOString() } })],
    });
    renderApp('/bookings');

    const article = within(await card('Rock Night'));
    expect(article.getByText('Past event')).toBeInTheDocument();
    expect(article.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
  });

  it('shows an empty state with a way back to the events', async () => {
    serve({ bookings: [] });
    renderApp('/bookings');

    expect(await screen.findByRole('heading', { name: 'No bookings yet' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/');
  });

  it('shows a failure screen with the server message and recovers on retry', async () => {
    let calls = 0;
    mockFetch((url) =>
      url.endsWith('/bookings/holds')
        ? jsonResponse({ holds: [] })
        : ++calls === 1
          ? jsonResponse({ error: { message: 'Database is down' } }, 500)
          : jsonResponse({ bookings: [makeBooking()] }),
    );
    const { user } = renderApp('/bookings');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load bookings');
    expect(alert).toHaveTextContent('Database is down');

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await card('Rock Night')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('refreshes the list on demand', async () => {
    const state = { bookings: [makeBooking()] };
    serve(state);
    const { user } = renderApp('/bookings');
    await card('Rock Night');

    state.bookings = [makeBooking({ id: 'b2', eventId: 'e2', event: { id: 'e2', name: 'Jazz Evening' } })];
    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await card('Jazz Evening')).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Rock Night' })).not.toBeInTheDocument();
  });

  it('keeps showing the bookings and toasts when a refresh fails', async () => {
    let calls = 0;
    mockFetch((url) =>
      url.endsWith('/bookings/holds')
        ? jsonResponse({ holds: [] })
        : calls++ === 0
          ? jsonResponse({ bookings: [makeBooking()] })
          : jsonResponse({ error: { message: 'Server error' } }, 500),
    );
    const { user } = renderApp('/bookings');
    await card('Rock Night');

    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not refresh bookings/i);
    expect(screen.getByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
  });

  it('signs the user out and explains why when the session is rejected', async () => {
    mockFetch(() => jsonResponse({ error: { message: 'Invalid or expired token' } }, 401));
    renderApp('/bookings');

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByText(/your session has expired/i)).toBeInTheDocument();
  });
});

describe('cancelling a booking', () => {
  it('opens a confirmation with the booking details, focused on the safe choice', async () => {
    serve({ bookings: [makeBooking()] });
    const { user } = renderApp('/bookings');

    const dialog = await openCancel(user);

    expect(within(dialog).getByText('Rock Night')).toBeInTheDocument();
    expect(within(dialog).getByText(/2 tickets/)).toBeInTheDocument();
    expect(within(dialog).getByText(/₹\s?2,999/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Keep booking' })).toHaveFocus();
    expect(within(dialog).getByRole('button', { name: 'Yes, cancel booking' })).toBeEnabled();
  });

  it('closes with Keep booking without sending a request and returns focus', async () => {
    const fetchMock = serve({ bookings: [makeBooking()] });
    const { user } = renderApp('/bookings');
    const article = within(await card('Rock Night'));
    const cancelButton = article.getByRole('button', { name: 'Cancel booking' });
    await user.click(cancelButton);
    const dialog = await screen.findByRole('dialog', { name: 'Cancel booking' });

    await user.click(within(dialog).getByRole('button', { name: 'Keep booking' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(cancelButton).toHaveFocus();
    expect(requestsTo(fetchMock, /\/cancel$/)).toHaveLength(0);
  });

  it('cancels the booking, confirms with a toast, closes and updates the card', async () => {
    const fetchMock = serve({ bookings: [makeBooking()] });
    const { user } = renderApp('/bookings');
    const dialog = await openCancel(user);

    await user.click(within(dialog).getByRole('button', { name: 'Yes, cancel booking' }));

    expect(await screen.findByText(/booking for rock night cancelled/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const article = within(await card('Rock Night'));
    expect(await article.findByText('Cancelled')).toBeInTheDocument();
    expect(article.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
    expect(requestsTo(fetchMock, /\/bookings\/b1\/cancel$/)).toEqual([
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
      }),
    ]);
    expect(requestsTo(fetchMock, /\/bookings\/me$/).length).toBeGreaterThanOrEqual(2);
  });

  it('closes as soon as the cancellation succeeds, without waiting for the list to refresh', async () => {
    const original = makeBooking();
    const cancelled = { ...original, status: 'CANCELLED' as const, canCancel: false };
    let done = false;
    let releaseRefresh!: (response: Response) => void;
    mockFetch((_url, init) => {
      if (init.method === 'POST') {
        done = true;
        return jsonResponse({ booking: cancelled });
      }
      if (done) {
        return new Promise<Response>((resolve) => {
          releaseRefresh = resolve;
        });
      }
      return jsonResponse({ bookings: [original] });
    });
    const { user } = renderApp('/bookings');
    const dialog = await openCancel(user);

    await user.click(within(dialog).getByRole('button', { name: 'Yes, cancel booking' }));

    expect(await screen.findByText(/booking for rock night cancelled/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('heading', { name: 'Already cancelled' })).not.toBeInTheDocument();

    await waitFor(() => expect(releaseRefresh).toBeTypeOf('function'));
    releaseRefresh(jsonResponse({ bookings: [cancelled] }));
    expect(await within(await card('Rock Night')).findByText('Cancelled')).toBeInTheDocument();
  });

  it('shows a busy state and blocks dismissal while the cancellation is in flight', async () => {
    let release!: (response: Response) => void;
    serve(
      { bookings: [makeBooking()] },
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    const { user } = renderApp('/bookings');
    const dialog = await openCancel(user);

    await user.click(within(dialog).getByRole('button', { name: 'Yes, cancel booking' }));

    const busy = await within(dialog).findByRole('button', { name: 'Cancelling…' });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute('aria-busy', 'true');
    expect(within(dialog).getByRole('button', { name: 'Keep booking' })).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: 'Close dialog' })).not.toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await waitFor(() => expect(release).toBeTypeOf('function'));
    release(jsonResponse({ booking: makeBooking({ status: 'CANCELLED', canCancel: false }) }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it.each([
    [409, 'Booking is already cancelled', 'Already cancelled'],
    [400, 'Cannot cancel a booking after the event has started', 'Event has started'],
    [404, 'Booking not found', 'Booking not found'],
  ])('explains when the booking can no longer be cancelled (%i)', async (status, message, heading) => {
    const state = { bookings: [makeBooking()] };
    serve(state, () => {
      if (status === 409) {
        state.bookings = state.bookings.map((booking) => ({ ...booking, status: 'CANCELLED', canCancel: false }));
      } else if (status === 400) {
        state.bookings = state.bookings.map((booking) => ({
          ...booking,
          canCancel: false,
          event: { ...booking.event, startsAt: new Date(Date.now() - 1000).toISOString() },
        }));
      } else {
        state.bookings = [];
      }
      return jsonResponse({ error: { message } }, status);
    });
    const { user } = renderApp('/bookings');
    const dialog = await openCancel(user);

    await user.click(within(dialog).getByRole('button', { name: 'Yes, cancel booking' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(await within(dialog).findByRole('heading', { name: heading })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Yes, cancel booking' })).not.toBeInTheDocument();
  });

  it('keeps the dialog open and lets the user retry after a network failure', async () => {
    const fetchMock = serve({ bookings: [makeBooking()] }, () => {
      throw new TypeError('Failed to fetch');
    });
    const { user } = renderApp('/bookings');
    const dialog = await openCancel(user);

    await user.click(within(dialog).getByRole('button', { name: 'Yes, cancel booking' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to reach the server/i);
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Yes, cancel booking' })).toBeEnabled());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(requestsTo(fetchMock, /\/cancel$/)).toHaveLength(1);
    expect(requestsTo(fetchMock, /\/bookings\/me$/)).toHaveLength(1);
  });

  it('signs the user out without a duplicate error toast when the session has expired', async () => {
    serve({ bookings: [makeBooking()] }, () =>
      jsonResponse({ error: { message: 'Invalid or expired token' } }, 401),
    );
    const { user } = renderApp('/bookings');
    const dialog = await openCancel(user);

    await user.click(within(dialog).getByRole('button', { name: 'Yes, cancel booking' }));

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByText(/your session has expired/i)).toBeInTheDocument();
    expect(screen.queryByText('Invalid or expired token')).not.toBeInTheDocument();
  });
});
