import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { EventItem } from '../api/types.js';
import { jsonResponse, lastRequest, mockFetch } from '../test/fetch-mock.js';
import { renderApp, signIn } from '../test/render-app.js';

const DAY = 86_400_000;

function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'e1',
    code: 'ROCK-1',
    name: 'Rock Night',
    venue: 'City Arena',
    category: 'concert',
    startsAt: new Date(Date.now() + 7 * DAY).toISOString(),
    price: 1499.5,
    seatsAvailable: 120,
    ...overrides,
  };
}

const respondWith = (events: EventItem[]) => mockFetch(() => jsonResponse({ events }));
const card = (name: string) => screen.findByRole('article', { name });

beforeEach(() => signIn());

describe('HomePage (events dashboard)', () => {
  it('greets the signed-in user', async () => {
    respondWith([]);
    renderApp('/');

    expect(await screen.findByRole('heading', { name: /welcome, asha/i })).toBeInTheDocument();
  });

  it('requests upcoming events with the bearer token', async () => {
    const fetchMock = respondWith([makeEvent()]);
    renderApp('/');

    await card('Rock Night');

    const request = lastRequest(fetchMock);
    expect(request.url).toMatch(/\/events$/);
    expect(request.headers['Authorization']).toBe('Bearer test-token');
  });

  it('shows a loading skeleton, then the events', async () => {
    let release!: (response: Response) => void;
    mockFetch(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    renderApp('/');

    expect(screen.getByRole('status', { name: /loading events/i })).toBeInTheDocument();
    await waitFor(() => expect(release).toBeTypeOf('function'));

    release(jsonResponse({ events: [makeEvent()] }));

    expect(await card('Rock Night')).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: /loading events/i })).not.toBeInTheDocument();
  });

  it('renders each event with its details and a count', async () => {
    respondWith([makeEvent()]);
    renderApp('/');

    const article = within(await card('Rock Night'));
    expect(article.getByText('City Arena')).toBeInTheDocument();
    expect(article.getByText('Concert')).toBeInTheDocument();
    expect(article.getByText(/₹\s?1,499\.50/)).toBeInTheDocument();
    expect(article.getByText('120 seats left')).toBeInTheDocument();
    expect(screen.getByText('1 event')).toBeInTheDocument();
  });

  it('flags events that are almost full', async () => {
    respondWith([makeEvent({ seatsAvailable: 4 })]);
    renderApp('/');

    expect(within(await card('Rock Night')).getByText('Almost full')).toBeInTheDocument();
  });

  it('disables Book for a sold-out event', async () => {
    respondWith([makeEvent({ seatsAvailable: 0 })]);
    renderApp('/');

    expect(within(await card('Rock Night')).getByRole('button', { name: 'Sold out' })).toBeDisabled();
  });

  it('disables Book for an event that has already started', async () => {
    respondWith([makeEvent({ startsAt: new Date(Date.now() - DAY).toISOString() })]);
    renderApp('/');

    expect(within(await card('Rock Night')).getByRole('button', { name: 'Started' })).toBeDisabled();
  });

  it('enables Book for a bookable event', async () => {
    respondWith([makeEvent()]);
    renderApp('/');

    expect(within(await card('Rock Night')).getByRole('button', { name: 'Book' })).toBeEnabled();
  });

  it('shows an empty state when there are no upcoming events', async () => {
    respondWith([]);
    renderApp('/');

    expect(await screen.findByRole('heading', { name: 'No upcoming events' })).toBeInTheDocument();
  });

  it('shows a failure screen with the server message and recovers on retry', async () => {
    let calls = 0;
    mockFetch(() =>
      ++calls === 1
        ? jsonResponse({ error: { message: 'Database is down' } }, 500)
        : jsonResponse({ events: [makeEvent()] }),
    );
    const { user } = renderApp('/');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load events');
    expect(alert).toHaveTextContent('Database is down');

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await card('Rock Night')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows a friendly failure screen when the server is unreachable', async () => {
    mockFetch(() => {
      throw new TypeError('Failed to fetch');
    });
    renderApp('/');

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to reach the server/i);
  });

  it('refreshes the list on demand', async () => {
    let calls = 0;
    const fetchMock = mockFetch(() =>
      jsonResponse({ events: [calls++ === 0 ? makeEvent() : makeEvent({ id: 'e2', name: 'Jazz Evening' })] }),
    );
    const { user } = renderApp('/');
    await card('Rock Night');

    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await card('Jazz Evening')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('keeps showing events and toasts when a refresh fails', async () => {
    let calls = 0;
    mockFetch(() =>
      calls++ === 0 ? jsonResponse({ events: [makeEvent()] }) : jsonResponse({ error: { message: 'Server error' } }, 500),
    );
    const { user } = renderApp('/');
    await card('Rock Night');

    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not refresh events/i);
    expect(screen.getByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
  });

  it('signs the user out and explains why when the session is rejected', async () => {
    mockFetch(() => jsonResponse({ error: { message: 'Invalid or expired token' } }, 401));
    renderApp('/');

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByText(/your session has expired/i)).toBeInTheDocument();
  });
});
