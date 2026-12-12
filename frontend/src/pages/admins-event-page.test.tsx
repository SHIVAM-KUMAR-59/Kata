import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { serveEvents } from '../test/events-server.js';
import { DAY, makeEvent } from '../test/factories.js';
import { jsonResponse, mockFetch } from '../test/fetch-mock.js';
import { renderApp, signIn, testAdmin } from '../test/render-app.js';

const card = (name: string) => screen.findByRole('article', { name });

beforeEach(() => signIn(testAdmin));

describe('admin access', () => {
  it('shows an admin-only screen to regular users without loading anything', async () => {
    signIn();
    const fetchMock = serveEvents({ events: [] });
    renderApp('/admin/events');

    expect(await screen.findByRole('heading', { name: 'Admins only' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to events' })).toHaveAttribute('href', '/');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('ManageEventsPage', () => {
  it('lists events with their details and management actions', async () => {
    serveEvents({ events: [makeEvent(), makeEvent({ id: 'e2', code: 'JAZZ-1', name: 'Jazz Evening', seatsAvailable: 1 })] });
    renderApp('/admin/events');

    expect(await screen.findByRole('heading', { name: 'Manage events' })).toBeInTheDocument();
    const rock = within(await card('Rock Night'));
    expect(rock.getByText('ROCK-1')).toBeInTheDocument();
    expect(rock.getByText('Concert')).toBeInTheDocument();
    expect(rock.getByText('City Arena')).toBeInTheDocument();
    expect(rock.getByText(/₹\s?1,499\.50/)).toBeInTheDocument();
    expect(rock.getByText('120 seats')).toBeInTheDocument();
    for (const name of ['Edit', 'Add seats', 'Delete']) {
      expect(rock.getByRole('button', { name })).toBeEnabled();
    }
    expect(within(await card('Jazz Evening')).getByText('1 seat')).toBeInTheDocument();
    expect(screen.getByText('2 events')).toBeInTheDocument();
  });

  it('shows a loading skeleton, then the events', async () => {
    let release!: (response: Response) => void;
    mockFetch(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    renderApp('/admin/events');

    expect(screen.getByRole('status', { name: /loading events/i })).toBeInTheDocument();
    await waitFor(() => expect(release).toBeTypeOf('function'));

    release(jsonResponse({ events: [makeEvent()] }));

    expect(await card('Rock Night')).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: /loading events/i })).not.toBeInTheDocument();
  });

  it('shows an empty state when there are no events', async () => {
    serveEvents({ events: [] });
    renderApp('/admin/events');

    expect(await screen.findByRole('heading', { name: 'No events yet' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New event' })).toBeEnabled();
  });

  it('shows a failure screen with the server message and recovers on retry', async () => {
    let calls = 0;
    mockFetch(() =>
      ++calls === 1
        ? jsonResponse({ error: { message: 'Database is down' } }, 500)
        : jsonResponse({ events: [makeEvent()] }),
    );
    const { user } = renderApp('/admin/events');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load events');
    expect(alert).toHaveTextContent('Database is down');

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await card('Rock Night')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('refreshes the list on demand', async () => {
    const state = { events: [makeEvent()] };
    serveEvents(state);
    const { user } = renderApp('/admin/events');
    await card('Rock Night');

    state.events = [makeEvent({ id: 'e2', name: 'Jazz Evening' })];
    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await card('Jazz Evening')).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Rock Night' })).not.toBeInTheDocument();
  });

  it('keeps showing the events and toasts when a refresh fails', async () => {
    let calls = 0;
    mockFetch(() =>
      calls++ === 0 ? jsonResponse({ events: [makeEvent()] }) : jsonResponse({ error: { message: 'Server error' } }, 500),
    );
    const { user } = renderApp('/admin/events');
    await card('Rock Night');

    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not refresh events/i);
    expect(screen.getByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
  });

  it('signs the user out and explains why when the session is rejected', async () => {
    mockFetch(() => jsonResponse({ error: { message: 'Invalid or expired token' } }, 401));
    renderApp('/admin/events');

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByText(/your session has expired/i)).toBeInTheDocument();
  });

  it('flags sold-out, started and almost-full events', async () => {
    serveEvents({
      events: [
        makeEvent({ id: 'e1', name: 'Sold Out Show', seatsAvailable: 0 }),
        makeEvent({ id: 'e2', name: 'Old Show', startsAt: new Date(Date.now() - DAY).toISOString() }),
        makeEvent({ id: 'e3', name: 'Nearly Full', seatsAvailable: 4 }),
      ],
    });
    renderApp('/admin/events');

    expect(within(await card('Sold Out Show')).getByText('Sold out')).toBeInTheDocument();
    expect(within(await card('Old Show')).getByText('Started')).toBeInTheDocument();
    expect(within(await card('Nearly Full')).getByText('Almost full')).toBeInTheDocument();
  });
});
