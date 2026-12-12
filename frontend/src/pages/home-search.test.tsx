import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { EventItem } from '../api/types.js';
import { jsonResponse, mockFetch } from '../test/fetch-mock.js';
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

const rock = makeEvent();
const jazz = makeEvent({ id: 'e2', code: 'JAZZ-1', name: 'Jazz Evening', venue: 'Blue Room', price: 800 });

type FetchMock = ReturnType<typeof mockFetch>;

const defaultSearch = (params: URLSearchParams) =>
  jsonResponse({ events: params.get('name') === 'jazz' ? [jazz] : [rock, jazz] });

/** Serves the plain list at /events and runs `onSearch` for /events/search. */
function serve(onSearch: (params: URLSearchParams) => Response | Promise<Response> = defaultSearch) {
  return mockFetch((url) => {
    const parsed = new URL(url);
    return parsed.pathname.endsWith('/events/search') ? onSearch(parsed.searchParams) : jsonResponse({ events: [rock, jazz] });
  });
}

const searchRequests = (fetchMock: FetchMock) =>
  fetchMock.mock.calls.map(([input]) => new URL(String(input))).filter((url) => url.pathname.endsWith('/events/search'));
const lastSearch = (fetchMock: FetchMock) => searchRequests(fetchMock).at(-1);

const card = (name: string) => screen.findByRole('article', { name });
const searchbox = () => screen.getByRole('searchbox', { name: 'Search events' });
const openFilters = (user: ReturnType<typeof renderApp>['user']) =>
  user.click(screen.getByRole('button', { name: /^filters/i }));

beforeEach(() => signIn());

describe('HomePage search and filters', () => {
  it('searches by name after a short pause, with a single request', async () => {
    const fetchMock = serve();
    const { user } = renderApp('/');
    await card('Rock Night');

    await user.type(searchbox(), 'jazz');

    await waitFor(() => expect(screen.queryByRole('article', { name: 'Rock Night' })).not.toBeInTheDocument());
    expect(screen.getByRole('article', { name: 'Jazz Evening' })).toBeInTheDocument();
    expect(searchRequests(fetchMock)).toHaveLength(1);
    expect(lastSearch(fetchMock)?.searchParams.get('name')).toBe('jazz');
  });

  it('keeps the current results visible, marked busy, while a new search loads', async () => {
    let release!: (response: Response) => void;
    serve(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    const { user } = renderApp('/');
    await card('Rock Night');

    await user.type(searchbox(), 'jazz');
    await waitFor(() => expect(release).toBeTypeOf('function'));

    const rockCard = screen.getByRole('article', { name: 'Rock Night' });
    expect(rockCard.closest('[aria-busy="true"]')).not.toBeNull();

    release(jsonResponse({ events: [jazz] }));

    await waitFor(() => expect(screen.queryByRole('article', { name: 'Rock Night' })).not.toBeInTheDocument());
    expect(screen.getByRole('article', { name: 'Jazz Evening' })).toBeInTheDocument();
  });

  it('mirrors the filters into the address bar', async () => {
    serve();
    const { user, router } = renderApp('/');
    await card('Rock Night');

    await user.type(searchbox(), 'jazz');

    await waitFor(() => expect(router.state.location.search).toBe('?name=jazz'));
  });

  it('restores filters from the address bar on load', async () => {
    const fetchMock = serve();
    renderApp('/?name=rock&category=concert&minPrice=100');

    await card('Rock Night');

    const request = lastSearch(fetchMock);
    expect(request?.searchParams.get('name')).toBe('rock');
    expect(request?.searchParams.get('category')).toBe('concert');
    expect(request?.searchParams.get('minPrice')).toBe('100');
    expect(searchbox()).toHaveValue('rock');
    expect(screen.getByRole('button', { name: 'Concert' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Min price')).toHaveValue(100);
  });

  it('filters by category with toggle chips', async () => {
    const fetchMock = serve();
    const { user, router } = renderApp('/');
    await card('Rock Night');
    await openFilters(user);
    const chip = screen.getByRole('button', { name: 'Concert' });

    await user.click(chip);

    await waitFor(() => expect(lastSearch(fetchMock)?.searchParams.get('category')).toBe('concert'));
    expect(chip).toHaveAttribute('aria-pressed', 'true');

    await user.click(chip);

    await waitFor(() => expect(chip).toHaveAttribute('aria-pressed', 'false'));
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(screen.getByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
  });

  it('filters by price range with a single request', async () => {
    const fetchMock = serve();
    const { user } = renderApp('/');
    await card('Rock Night');
    await openFilters(user);

    fireEvent.change(screen.getByLabelText('Min price'), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('Max price'), { target: { value: '900' } });

    await waitFor(() => {
      const request = lastSearch(fetchMock);
      expect(request?.searchParams.get('minPrice')).toBe('100');
      expect(request?.searchParams.get('maxPrice')).toBe('900');
    });
    expect(searchRequests(fetchMock)).toHaveLength(1);
  });

  it('filters by date range', async () => {
    const fetchMock = serve();
    const { user } = renderApp('/');
    await card('Rock Night');
    await openFilters(user);

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2027-03-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2027-03-31' } });

    await waitFor(() => {
      const request = lastSearch(fetchMock);
      expect(request?.searchParams.get('from')).toBe('2027-03-01');
      expect(request?.searchParams.get('to')).toBe('2027-03-31');
    });
  });

  it('shows an inline error and sends no request when the dates are reversed', async () => {
    const fetchMock = serve();
    const { user } = renderApp('/');
    await card('Rock Night');
    await openFilters(user);

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2027-03-31' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2027-03-01' } });

    expect(await screen.findByText('Must be on or before the end date')).toBeInTheDocument();
    expect(searchRequests(fetchMock).some((url) => url.searchParams.has('from') && url.searchParams.has('to'))).toBe(false);
    expect(screen.getByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
  });

  it('shows an inline error and sends no request when min price exceeds max price', async () => {
    const fetchMock = serve();
    const { user } = renderApp('/');
    await card('Rock Night');
    await openFilters(user);

    fireEvent.change(screen.getByLabelText('Min price'), { target: { value: '500' } });
    fireEvent.change(screen.getByLabelText('Max price'), { target: { value: '100' } });

    expect(await screen.findByText('Must not exceed the max price')).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(searchRequests(fetchMock)).toHaveLength(0);
    expect(screen.getByRole('article', { name: 'Rock Night' })).toBeInTheDocument();
  });

  it('shows a no-match state and clears the filters from it', async () => {
    serve(() => jsonResponse({ events: [] }));
    const { user } = renderApp('/');
    await card('Rock Night');

    await user.type(searchbox(), 'zzz');

    expect(await screen.findByRole('heading', { name: 'No matching events' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));

    expect(searchbox()).toHaveValue('');
    expect(await card('Rock Night')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'No matching events' })).not.toBeInTheDocument();
  });

  it('clears everything with the Clear all button', async () => {
    serve();
    const { user, router } = renderApp('/');
    await card('Rock Night');
    await user.type(searchbox(), 'jazz');

    await user.click(await screen.findByRole('button', { name: 'Clear all' }));

    expect(searchbox()).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Clear all' })).not.toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).toBe(''));
  });

  it('shows the failure screen when a search fails and recovers on retry', async () => {
    let failNext = true;
    serve(() => {
      if (failNext) {
        failNext = false;
        return jsonResponse({ error: { message: 'Search is unavailable' } }, 500);
      }
      return jsonResponse({ events: [jazz] });
    });
    const { user } = renderApp('/');
    await card('Rock Night');

    await user.type(searchbox(), 'jazz');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load events');
    expect(alert).toHaveTextContent('Search is unavailable');

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await card('Jazz Evening')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
