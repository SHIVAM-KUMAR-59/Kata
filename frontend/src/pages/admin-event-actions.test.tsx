import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { serveEvents } from '../test/events-server.js';
import { makeEvent } from '../test/factories.js';
import { jsonResponse, requestsTo } from '../test/fetch-mock.js';
import { renderApp, signIn, testAdmin } from '../test/render-app.js';

type User = ReturnType<typeof renderApp>['user'];
type Server = ReturnType<typeof serveEvents>;

const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const card = (name: string) => screen.findByRole('article', { name });
const deletes = (fetchMock: Server) => requestsTo(fetchMock, /\/events\/e1$/).filter((request) => request.method === 'DELETE');
const seatPosts = (fetchMock: Server) => requestsTo(fetchMock, /\/events\/e1\/add-seats$/);

async function openDelete(user: User) {
  await user.click(within(await card('Rock Night')).getByRole('button', { name: 'Delete' }));
  return screen.findByRole('dialog', { name: 'Delete event' });
}

async function openSeats(user: User) {
  await user.click(within(await card('Rock Night')).getByRole('button', { name: 'Add seats' }));
  return screen.findByRole('dialog', { name: 'Add seats' });
}

beforeEach(() => signIn(testAdmin));

describe('deleting an event', () => {
  it('asks for confirmation with the event details, focused on the safe choice', async () => {
    serveEvents({ events: [makeEvent()] });
    const { user } = renderApp('/admin/events');

    const dialog = await openDelete(user);

    expect(within(dialog).getByText('Rock Night')).toBeInTheDocument();
    expect(within(dialog).getByText('ROCK-1 · City Arena')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Keep event' })).toHaveFocus();
    expect(within(dialog).getByRole('button', { name: 'Delete event' })).toBeEnabled();
  });

  it('closes with Keep event without sending anything and returns focus', async () => {
    const fetchMock = serveEvents({ events: [makeEvent()] });
    const { user } = renderApp('/admin/events');
    const deleteButton = within(await card('Rock Night')).getByRole('button', { name: 'Delete' });
    await user.click(deleteButton);
    const dialog = await screen.findByRole('dialog', { name: 'Delete event' });

    await user.click(within(dialog).getByRole('button', { name: 'Keep event' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(deleteButton).toHaveFocus();
    expect(deletes(fetchMock)).toHaveLength(0);
  });

  it('deletes the event, confirms with a toast and removes it from the list', async () => {
    const fetchMock = serveEvents({ events: [makeEvent()] });
    const { user } = renderApp('/admin/events');
    const dialog = await openDelete(user);

    await user.click(within(dialog).getByRole('button', { name: 'Delete event' }));

    expect(await screen.findByText(/deleted rock night/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByRole('heading', { name: 'No events yet' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Rock Night' })).not.toBeInTheDocument();
    expect(deletes(fetchMock)).toEqual([
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer test-token' }) }),
    ]);
  });

  it('shows a busy state and blocks dismissal while the event is being deleted', async () => {
    let release!: (response: Response) => void;
    serveEvents(
      { events: [makeEvent()] },
      {
        remove: () =>
          new Promise<Response>((resolve) => {
            release = resolve;
          }),
      },
    );
    const { user } = renderApp('/admin/events');
    const dialog = await openDelete(user);

    await user.click(within(dialog).getByRole('button', { name: 'Delete event' }));

    const busy = await within(dialog).findByRole('button', { name: 'Deleting…' });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute('aria-busy', 'true');
    expect(within(dialog).getByRole('button', { name: 'Keep event' })).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: 'Close dialog' })).not.toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await waitFor(() => expect(release).toBeTypeOf('function'));
    release(jsonResponse(null, 204));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('explains that an event with bookings cannot be deleted and keeps it listed', async () => {
    serveEvents(
      { events: [makeEvent()] },
      { remove: () => jsonResponse({ error: { message: 'Event has bookings and cannot be deleted' } }, 409) },
    );
    const { user } = renderApp('/admin/events');
    const dialog = await openDelete(user);

    await user.click(within(dialog).getByRole('button', { name: 'Delete event' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Event has bookings and cannot be deleted');
    expect(await within(dialog).findByRole('heading', { name: 'Event has bookings' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Delete event' })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
  });

  it('explains when the event was already deleted', async () => {
    const state = { events: [makeEvent()] };
    serveEvents(state, {
      remove: () => {
        state.events = [];
        return jsonResponse({ error: { message: 'Event not found' } }, 404);
      },
    });
    const { user } = renderApp('/admin/events');
    const dialog = await openDelete(user);

    await user.click(within(dialog).getByRole('button', { name: 'Delete event' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Event not found');
    expect(await within(dialog).findByRole('heading', { name: 'Event not found' })).toBeInTheDocument();
  });

  it('keeps the dialog open and lets the user retry after a network failure', async () => {
    const fetchMock = serveEvents(
      { events: [makeEvent()] },
      {
        remove: () => {
          throw new TypeError('Failed to fetch');
        },
      },
    );
    const { user } = renderApp('/admin/events');
    const dialog = await openDelete(user);

    await user.click(within(dialog).getByRole('button', { name: 'Delete event' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to reach the server/i);
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Delete event' })).toBeEnabled());
    expect(deletes(fetchMock)).toHaveLength(1);
  });

  it('signs the user out without a duplicate error toast when the session has expired', async () => {
    serveEvents(
      { events: [makeEvent()] },
      { remove: () => jsonResponse({ error: { message: 'Invalid or expired token' } }, 401) },
    );
    const { user } = renderApp('/admin/events');
    const dialog = await openDelete(user);

    await user.click(within(dialog).getByRole('button', { name: 'Delete event' }));

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByText(/your session has expired/i)).toBeInTheDocument();
    expect(screen.queryByText('Invalid or expired token')).not.toBeInTheDocument();
  });
});

describe('adding seats', () => {
  it('shows the current seats and a live total as the amount changes', async () => {
    serveEvents({ events: [makeEvent()] });
    const { user } = renderApp('/admin/events');

    const dialog = await openSeats(user);

    expect(within(dialog).getByLabelText('Seats to add')).toHaveFocus();
    expect(within(dialog).getByText('Currently').parentElement).toHaveTextContent('120');

    fill('Seats to add', '50');

    expect(within(dialog).getByText('After adding').parentElement).toHaveTextContent('170');
  });

  it('fills the amount from the quick buttons', async () => {
    serveEvents({ events: [makeEvent()] });
    const { user } = renderApp('/admin/events');
    const dialog = await openSeats(user);

    await user.click(within(dialog).getByRole('button', { name: '+50' }));

    expect(within(dialog).getByLabelText('Seats to add')).toHaveValue(50);
    expect(within(dialog).getByText('After adding').parentElement).toHaveTextContent('170');
  });

  it.each([
    ['', 'Enter how many seats to add'],
    ['0', 'Use a whole number of 1 or more'],
    ['10001', 'Add at most 10000 at a time'],
  ])('shows an inline error and sends nothing for "%s"', async (value, message) => {
    const fetchMock = serveEvents({ events: [makeEvent()] });
    const { user } = renderApp('/admin/events');
    const dialog = await openSeats(user);
    if (value) fill('Seats to add', value);

    await user.click(within(dialog).getByRole('button', { name: 'Add seats' }));

    expect(await within(dialog).findByText(message)).toBeInTheDocument();
    expect(seatPosts(fetchMock)).toHaveLength(0);
  });

  it('adds the seats, confirms with a toast, closes and shows the new total', async () => {
    const fetchMock = serveEvents({ events: [makeEvent()] });
    const { user } = renderApp('/admin/events');
    const dialog = await openSeats(user);
    fill('Seats to add', '50');

    await user.click(within(dialog).getByRole('button', { name: 'Add seats' }));

    expect(await screen.findByText(/added 50 seats to rock night/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('170 seats')).toBeInTheDocument();
    expect(seatPosts(fetchMock)).toEqual([
      expect.objectContaining({
        method: 'POST',
        body: { seats: 50 },
        headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
      }),
    ]);
  });

  it('shows a busy state and blocks dismissal while the seats are being added', async () => {
    let release!: (response: Response) => void;
    serveEvents(
      { events: [makeEvent()] },
      {
        addSeats: () =>
          new Promise<Response>((resolve) => {
            release = resolve;
          }),
      },
    );
    const { user } = renderApp('/admin/events');
    const dialog = await openSeats(user);
    fill('Seats to add', '50');

    await user.click(within(dialog).getByRole('button', { name: 'Add seats' }));

    const busy = await within(dialog).findByRole('button', { name: 'Adding…' });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute('aria-busy', 'true');
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: 'Close dialog' })).not.toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await waitFor(() => expect(release).toBeTypeOf('function'));
    release(jsonResponse({ event: makeEvent({ seatsAvailable: 170 }) }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('explains when the event no longer exists', async () => {
    const state = { events: [makeEvent()] };
    serveEvents(state, {
      addSeats: () => {
        state.events = [];
        return jsonResponse({ error: { message: 'Event not found' } }, 404);
      },
    });
    const { user } = renderApp('/admin/events');
    const dialog = await openSeats(user);
    fill('Seats to add', '50');

    await user.click(within(dialog).getByRole('button', { name: 'Add seats' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Event not found');
    expect(await within(dialog).findByRole('heading', { name: 'Event not found' })).toBeInTheDocument();
  });

  it('keeps the dialog open and lets the user retry after a network failure', async () => {
    const fetchMock = serveEvents(
      { events: [makeEvent()] },
      {
        addSeats: () => {
          throw new TypeError('Failed to fetch');
        },
      },
    );
    const { user } = renderApp('/admin/events');
    const dialog = await openSeats(user);
    fill('Seats to add', '50');

    await user.click(within(dialog).getByRole('button', { name: 'Add seats' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to reach the server/i);
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Add seats' })).toBeEnabled());
    expect(within(dialog).getByLabelText('Seats to add')).toHaveValue(50);
    expect(seatPosts(fetchMock)).toHaveLength(1);
  });

  it('signs the user out without a duplicate error toast when the session has expired', async () => {
    serveEvents(
      { events: [makeEvent()] },
      { addSeats: () => jsonResponse({ error: { message: 'Invalid or expired token' } }, 401) },
    );
    const { user } = renderApp('/admin/events');
    const dialog = await openSeats(user);
    fill('Seats to add', '50');

    await user.click(within(dialog).getByRole('button', { name: 'Add seats' }));

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByText(/your session has expired/i)).toBeInTheDocument();
    expect(screen.queryByText('Invalid or expired token')).not.toBeInTheDocument();
  });
});
