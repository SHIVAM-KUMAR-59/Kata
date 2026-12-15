import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { EventItem } from '../api/types.js';
import { jsonResponse, mockFetch, requestsTo } from '../test/fetch-mock.js';
import { renderApp, signIn } from '../test/render-app.js';
import { makeEvent } from '../test/factories.js';

interface ServerState {
  events: EventItem[];
}

function bookingResponse(tickets: number, price = 1499.5): Response {
  return jsonResponse(
    {
      booking: {
        id: 'b1',
        userId: 'user-1',
        eventId: 'e1',
        tickets,
        totalPrice: price * tickets,
        status: 'CONFIRMED',
        bookedAt: new Date().toISOString(),
        cancelledAt: null,
      },
    },
    201,
  );
}

/**
 * Serves the events list from `state`. Bookings go to `onBook`, which by default
 * succeeds and takes the seats, so the refreshed list shows the new count.
 */
function serve(state: ServerState, onBook?: (tickets: number) => Response | Promise<Response>) {
  const holds: { id: string; eventId: string; tickets: number; expiresAt: string }[] = [];
  return mockFetch((url, init) => {
    const { pathname } = new URL(url);
    if (init.method === 'POST' && pathname.endsWith('/events/e1/hold')) {
      const { tickets } = JSON.parse(String(init.body)) as { tickets: number };
      const hold = { id: 'h1', eventId: 'e1', tickets, expiresAt: new Date(Date.now() + 600_000).toISOString() };
      holds.push(hold);
      state.events = state.events.map((event) => ({ ...event, seatsAvailable: event.seatsAvailable - tickets }));
      return jsonResponse({ hold }, 201);
    }
    if (pathname.endsWith('/bookings/holds') && init.method !== 'POST') return jsonResponse({ holds });
    if (init.method === 'POST' && pathname.endsWith('/bookings/holds/h1/release')) {
      const hold = holds.pop();
      if (hold) state.events = state.events.map((event) => ({ ...event, seatsAvailable: event.seatsAvailable + hold.tickets }));
      return jsonResponse({ hold });
    }
    if (init.method === 'POST' && pathname.endsWith('/bookings/holds/h1/book')) {
      const hold = holds.pop();
      return bookingResponse(hold?.tickets ?? 1);
    }
    if (init.method === 'POST' && pathname.endsWith('/events/e1/book')) {
      const { tickets } = JSON.parse(String(init.body)) as { tickets: number };
      if (onBook) return onBook(tickets);
      state.events = state.events.map((event) => ({ ...event, seatsAvailable: event.seatsAvailable - tickets }));
      return bookingResponse(tickets);
    }
    return jsonResponse({ events: state.events });
  });
}

type User = ReturnType<typeof renderApp>['user'];

async function openDialog(user: User) {
  await user.click(await screen.findByRole('button', { name: 'Book' }));
  return screen.findByRole('dialog', { name: 'Book tickets' });
}

const spinbuttonOf = (dialog: HTMLElement) => within(dialog).getByRole('spinbutton', { name: 'Number of tickets' });
const totalOf = (dialog: HTMLElement) => within(dialog).getByText('Total').parentElement;

/** Raises the ticket count from 1 to `count` with the plus button. */
async function pick(user: User, dialog: HTMLElement, count: number) {
  for (let ticket = 1; ticket < count; ticket++) {
    await user.click(within(dialog).getByRole('button', { name: 'Increase tickets' }));
  }
}

beforeEach(() => signIn());

describe('booking dialog', () => {
  it('opens for the chosen event with one ticket selected', async () => {
    serve({ events: [makeEvent()] });
    const { user } = renderApp('/');

    const dialog = await openDialog(user);

    expect(within(dialog).getByText('Rock Night')).toBeInTheDocument();
    expect(within(dialog).getByText('City Arena')).toBeInTheDocument();
    expect(spinbuttonOf(dialog)).toHaveAttribute('aria-valuenow', '1');
    expect(totalOf(dialog)).toHaveTextContent(/₹\s?1,499\.50/);
    expect(within(dialog).getByRole('button', { name: 'Confirm booking' })).toBeEnabled();
  });

  it('updates the total as the ticket count changes', async () => {
    serve({ events: [makeEvent()] });
    const { user } = renderApp('/');
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole('button', { name: 'Increase tickets' }));
    expect(spinbuttonOf(dialog)).toHaveAttribute('aria-valuenow', '2');
    expect(totalOf(dialog)).toHaveTextContent(/₹\s?2,999/);

    await user.click(within(dialog).getByRole('button', { name: 'Decrease tickets' }));
    expect(spinbuttonOf(dialog)).toHaveAttribute('aria-valuenow', '1');
    expect(totalOf(dialog)).toHaveTextContent(/₹\s?1,499\.50/);
  });

  it('keeps the ticket count between 1 and 5', async () => {
    serve({ events: [makeEvent()] });
    const { user } = renderApp('/');
    const dialog = await openDialog(user);
    expect(within(dialog).getByRole('button', { name: 'Decrease tickets' })).toBeDisabled();

    await pick(user, dialog, 5);

    expect(spinbuttonOf(dialog)).toHaveAttribute('aria-valuenow', '5');
    expect(within(dialog).getByRole('button', { name: 'Increase tickets' })).toBeDisabled();
    expect(within(dialog).getByText('Up to 5 per booking')).toBeInTheDocument();
  });

  it('never offers more tickets than there are seats left', async () => {
    serve({ events: [makeEvent({ seatsAvailable: 3 })] });
    const { user } = renderApp('/');
    const dialog = await openDialog(user);

    await pick(user, dialog, 3);

    expect(spinbuttonOf(dialog)).toHaveAttribute('aria-valuenow', '3');
    expect(within(dialog).getByRole('button', { name: 'Increase tickets' })).toBeDisabled();
    expect(within(dialog).getByText('Only 3 seats left')).toBeInTheDocument();
  });

  it('can be driven from the keyboard', async () => {
    serve({ events: [makeEvent()] });
    const { user } = renderApp('/');
    const dialog = await openDialog(user);
    const spin = spinbuttonOf(dialog);
    expect(spin).toHaveFocus();

    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(spin).toHaveAttribute('aria-valuenow', '3');

    await user.keyboard('{ArrowDown}');
    expect(spin).toHaveAttribute('aria-valuenow', '2');

    await user.keyboard('{End}');
    expect(spin).toHaveAttribute('aria-valuenow', '5');

    await user.keyboard('{Home}');
    expect(spin).toHaveAttribute('aria-valuenow', '1');
  });

  it('books the tickets, confirms with a toast, closes and shows the new seat count', async () => {
    const fetchMock = serve({ events: [makeEvent()] });
    const { user } = renderApp('/');
    const dialog = await openDialog(user);
    await pick(user, dialog, 2);

    await user.click(within(dialog).getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByText(/booked 2 tickets for rock night/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('118 seats left')).toBeInTheDocument();
    expect(requestsTo(fetchMock, /\/events\/e1\/book$/)).toEqual([
      expect.objectContaining({
        method: 'POST',
        body: { tickets: 2 },
        headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
      }),
    ]);
  });

  it('holds the selected seats and offers to book or release the hold', async () => {
    const fetchMock = serve({ events: [makeEvent()] });
    const { user } = renderApp('/');
    const dialog = await openDialog(user);
    await pick(user, dialog, 2);

    await user.click(within(dialog).getByRole('button', { name: 'Hold tickets' }));

    expect(await within(dialog).findByText(/2 tickets held/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Book held tickets' })).toBeEnabled();
    expect(within(dialog).getByRole('button', { name: 'Release hold' })).toBeEnabled();
    expect(requestsTo(fetchMock, /\/events\/e1\/hold$/)).toEqual([
      expect.objectContaining({ method: 'POST', body: { tickets: 2 } }),
    ]);
  });

  it('lets the user release their hold and makes the seats available again', async () => {
    serve({ events: [makeEvent()] });
    const { user } = renderApp('/');
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Hold tickets' }));
    await within(dialog).findByText(/1 ticket held/i);

    await user.click(within(dialog).getByRole('button', { name: 'Release hold' }));

    expect(await within(dialog).findByRole('button', { name: 'Hold tickets' })).toBeEnabled();
  });

  it('books held tickets without asking the user to select them again', async () => {
    serve({ events: [makeEvent()] });
    const { user } = renderApp('/');
    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Hold tickets' }));
    await within(dialog).findByText(/1 ticket held/i);

    await user.click(within(dialog).getByRole('button', { name: 'Book held tickets' }));

    expect(await screen.findByText(/booked 1 ticket for rock night/i)).toBeInTheDocument();
  });

  it('shows a busy state and blocks dismissal while the booking is in flight', async () => {
    let release!: (response: Response) => void;
    serve(
      { events: [makeEvent()] },
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    const { user } = renderApp('/');
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole('button', { name: 'Confirm booking' }));

    const busy = await within(dialog).findByRole('button', { name: 'Booking…' });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute('aria-busy', 'true');
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Increase tickets' })).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: 'Close dialog' })).not.toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await waitFor(() => expect(release).toBeTypeOf('function'));
    release(bookingResponse(1));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows the server message and adapts when someone else took the seats', async () => {
    const state = { events: [makeEvent({ seatsAvailable: 8 })] };
    serve(state, () => {
      state.events = [makeEvent({ seatsAvailable: 2 })];
      return jsonResponse({ error: { message: 'Only 2 seat(s) available' } }, 409);
    });
    const { user } = renderApp('/');
    const dialog = await openDialog(user);
    await pick(user, dialog, 6);

    await user.click(within(dialog).getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Only 2 seat(s) available');
    await waitFor(() => expect(spinbuttonOf(dialog)).toHaveAttribute('aria-valuenow', '2'));
    expect(within(dialog).getByText('Only 2 seats left')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Increase tickets' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Confirm booking' })).toBeEnabled();
  });

  it('switches to a sold-out screen when the last seats go while the dialog is open', async () => {
    const state = { events: [makeEvent({ seatsAvailable: 3 })] };
    serve(state, () => {
      state.events = [makeEvent({ seatsAvailable: 0 })];
      return jsonResponse({ error: { message: 'Only 0 seat(s) available' } }, 409);
    });
    const { user } = renderApp('/');
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Only 0 seat(s) available');
    expect(await within(dialog).findByRole('heading', { name: 'Sold out' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Confirm booking' })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it.each([
    [400, 'This event has already started'],
    [404, 'Event not found'],
  ])('explains when the event can no longer be booked (%i)', async (status, message) => {
    const state = { events: [makeEvent()] };
    serve(state, () => {
      state.events = [];
      return jsonResponse({ error: { message } }, status);
    });
    const { user } = renderApp('/');
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(await within(dialog).findByRole('heading', { name: 'No longer available' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Confirm booking' })).not.toBeInTheDocument();
  });

  it('keeps the dialog open and lets the user retry after a network failure', async () => {
    const fetchMock = serve({ events: [makeEvent()] }, () => {
      throw new TypeError('Failed to fetch');
    });
    const { user } = renderApp('/');
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to reach the server/i);
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Confirm booking' })).toBeEnabled());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(requestsTo(fetchMock, /\/events$/)).toHaveLength(1);
  });

  it('closes with Cancel without booking and returns focus to the Book button', async () => {
    const fetchMock = serve({ events: [makeEvent()] });
    const { user } = renderApp('/');
    const bookButton = await screen.findByRole('button', { name: 'Book' });
    await user.click(bookButton);
    const dialog = await screen.findByRole('dialog', { name: 'Book tickets' });

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(bookButton).toHaveFocus();
    expect(requestsTo(fetchMock, /\/book$/)).toHaveLength(0);
  });

  it('closes with Escape', async () => {
    serve({ events: [makeEvent()] });
    const { user } = renderApp('/');
    const bookButton = await screen.findByRole('button', { name: 'Book' });
    await user.click(bookButton);
    await screen.findByRole('dialog', { name: 'Book tickets' });

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(bookButton).toHaveFocus();
  });

  it('signs the user out without a duplicate error toast when the session has expired', async () => {
    serve({ events: [makeEvent()] }, () => jsonResponse({ error: { message: 'Invalid or expired token' } }, 401));
    const { user } = renderApp('/');
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByText(/your session has expired/i)).toBeInTheDocument();
    expect(screen.queryByText('Invalid or expired token')).not.toBeInTheDocument();
  });

  it('closes as soon as the booking succeeds, without waiting for the list to refresh', async () => {
    let booked = false;
    let releaseRefresh!: (response: Response) => void;
    mockFetch((_url, init) => {
      if (init.method === 'POST') {
        booked = true;
        return bookingResponse(1);
      }
      if (booked) {
        return new Promise<Response>((resolve) => {
          releaseRefresh = resolve;
        });
      }
      return jsonResponse({ events: [makeEvent({ seatsAvailable: 1 })] });
    });
    const { user } = renderApp('/');
    const dialog = await openDialog(user);

    await user.click(within(dialog).getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByText(/booked 1 ticket for rock night/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('heading', { name: 'Sold out' })).not.toBeInTheDocument();

    await waitFor(() => expect(releaseRefresh).toBeTypeOf('function'));
    releaseRefresh(jsonResponse({ events: [makeEvent({ seatsAvailable: 0 })] }));
    expect(await screen.findByRole('button', { name: 'Sold out' })).toBeDisabled();
  });
});
