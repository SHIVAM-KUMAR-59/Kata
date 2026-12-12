import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fromLocalInputValue, toLocalInputValue } from '../features/admin/event-form.js';
import { serveEvents } from '../test/events-server.js';
import { DAY, makeEvent } from '../test/factories.js';
import { jsonResponse, requestsTo } from '../test/fetch-mock.js';
import { renderApp, signIn, testAdmin } from '../test/render-app.js';

type User = ReturnType<typeof renderApp>['user'];
type Server = ReturnType<typeof serveEvents>;

const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const futureLocal = (days: number) => toLocalInputValue(new Date(Date.now() + days * DAY).toISOString());
const card = (name: string) => screen.findByRole('article', { name });
const posts = (fetchMock: Server) => requestsTo(fetchMock, /\/events$/).filter((request) => request.method === 'POST');
const puts = (fetchMock: Server) => requestsTo(fetchMock, /\/events\/e1$/).filter((request) => request.method === 'PUT');

async function openCreate(user: User) {
  await user.click(await screen.findByRole('button', { name: 'New event' }));
  return screen.findByRole('dialog', { name: 'New event' });
}

async function openEdit(user: User, name = 'Rock Night') {
  await user.click(within(await card(name)).getByRole('button', { name: 'Edit' }));
  return screen.findByRole('dialog', { name: 'Edit event' });
}

function fillValid(overrides: Record<string, string> = {}) {
  const values = {
    'Event code': 'JAZZ-2027',
    Category: 'concert',
    Name: 'Jazz Evening',
    Venue: 'Blue Room',
    'Date and time': futureLocal(10),
    'Price (₹)': '800',
    Seats: '150',
    ...overrides,
  };
  for (const [label, value] of Object.entries(values)) fill(label, value);
}

beforeEach(() => signIn(testAdmin));

describe('creating an event', () => {
  it('opens an empty form with focus on the first field', async () => {
    serveEvents({ events: [makeEvent()] });
    const { user } = renderApp('/admin/events');

    const dialog = await openCreate(user);

    expect(within(dialog).getByLabelText('Event code')).toHaveValue('');
    expect(within(dialog).getByLabelText('Event code')).toHaveFocus();
    expect(within(dialog).getByRole('button', { name: 'Create event' })).toBeEnabled();
  });

  it('shows inline errors and sends nothing when the form is empty', async () => {
    const fetchMock = serveEvents({ events: [makeEvent()] });
    const { user } = renderApp('/admin/events');
    const dialog = await openCreate(user);

    await user.click(within(dialog).getByRole('button', { name: 'Create event' }));

    for (const message of [
      'Enter an event code',
      'Enter a name',
      'Enter a venue',
      'Enter a category',
      'Choose a date and time',
      'Enter a price',
      'Enter the number of seats',
    ]) {
      expect(within(dialog).getByText(message)).toBeInTheDocument();
    }
    expect(posts(fetchMock)).toHaveLength(0);
  });

  it('creates the event, confirms with a toast, closes and shows it in the list', async () => {
    const startsAt = futureLocal(10);
    const fetchMock = serveEvents({ events: [makeEvent()] });
    const { user } = renderApp('/admin/events');
    const dialog = await openCreate(user);
    fillValid({ 'Date and time': startsAt });

    await user.click(within(dialog).getByRole('button', { name: 'Create event' }));

    expect(await screen.findByText(/created jazz evening/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await card('Jazz Evening')).toBeInTheDocument();
    expect(posts(fetchMock)).toEqual([
      expect.objectContaining({
        body: {
          code: 'JAZZ-2027',
          name: 'Jazz Evening',
          venue: 'Blue Room',
          category: 'concert',
          startsAt: fromLocalInputValue(startsAt),
          price: 800,
          seatsAvailable: 150,
        },
        headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
      }),
    ]);
  });

  it('normalizes the code and category before sending', async () => {
    const fetchMock = serveEvents({ events: [makeEvent()] });
    const { user } = renderApp('/admin/events');
    const dialog = await openCreate(user);
    fillValid({ 'Event code': 'jazz-2027', Category: ' Concert ' });

    await user.click(within(dialog).getByRole('button', { name: 'Create event' }));

    await waitFor(() => expect(posts(fetchMock)).toHaveLength(1));
    expect(posts(fetchMock)[0]?.body).toMatchObject({ code: 'JAZZ-2027', category: 'concert' });
  });

  it('shows a busy state and blocks dismissal while the event is being created', async () => {
    let release!: (response: Response) => void;
    serveEvents(
      { events: [makeEvent()] },
      {
        create: () =>
          new Promise<Response>((resolve) => {
            release = resolve;
          }),
      },
    );
    const { user } = renderApp('/admin/events');
    const dialog = await openCreate(user);
    fillValid();

    await user.click(within(dialog).getByRole('button', { name: 'Create event' }));

    const busy = await within(dialog).findByRole('button', { name: 'Creating…' });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute('aria-busy', 'true');
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(within(dialog).getByLabelText('Name')).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: 'Close dialog' })).not.toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await waitFor(() => expect(release).toBeTypeOf('function'));
    release(jsonResponse({ event: makeEvent({ id: 'new-1', name: 'Jazz Evening' }) }, 201));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('flags a duplicate code on the field and in a toast, and clears it when the code changes', async () => {
    serveEvents(
      { events: [makeEvent()] },
      { create: () => jsonResponse({ error: { message: 'An event with this code already exists' } }, 409) },
    );
    const { user } = renderApp('/admin/events');
    const dialog = await openCreate(user);
    fillValid();

    await user.click(within(dialog).getByRole('button', { name: 'Create event' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('An event with this code already exists');
    expect(within(dialog).getByText('This code is already in use')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Create event' })).toBeEnabled();

    fill('Event code', 'JAZZ-2028');

    expect(within(dialog).queryByText('This code is already in use')).not.toBeInTheDocument();
  });

  it('shows the server message and keeps the form when the server rejects the values', async () => {
    serveEvents(
      { events: [makeEvent()] },
      { create: () => jsonResponse({ error: { message: 'startsAt: must be in the future' } }, 400) },
    );
    const { user } = renderApp('/admin/events');
    const dialog = await openCreate(user);
    fillValid();

    await user.click(within(dialog).getByRole('button', { name: 'Create event' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('startsAt: must be in the future');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Jazz Evening');
    expect(within(dialog).getByRole('button', { name: 'Create event' })).toBeEnabled();
  });

  it('keeps the form and lets the user retry after a network failure', async () => {
    const fetchMock = serveEvents(
      { events: [makeEvent()] },
      {
        create: () => {
          throw new TypeError('Failed to fetch');
        },
      },
    );
    const { user } = renderApp('/admin/events');
    const dialog = await openCreate(user);
    fillValid();

    await user.click(within(dialog).getByRole('button', { name: 'Create event' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to reach the server/i);
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Create event' })).toBeEnabled());
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Jazz Evening');
    expect(posts(fetchMock)).toHaveLength(1);
  });

  it('signs the user out without a duplicate error toast when the session has expired', async () => {
    serveEvents(
      { events: [makeEvent()] },
      { create: () => jsonResponse({ error: { message: 'Invalid or expired token' } }, 401) },
    );
    const { user } = renderApp('/admin/events');
    const dialog = await openCreate(user);
    fillValid();

    await user.click(within(dialog).getByRole('button', { name: 'Create event' }));

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByText(/your session has expired/i)).toBeInTheDocument();
    expect(screen.queryByText('Invalid or expired token')).not.toBeInTheDocument();
  });

  it('closes with Cancel without sending anything and returns focus to the button', async () => {
    const fetchMock = serveEvents({ events: [makeEvent()] });
    const { user } = renderApp('/admin/events');
    const newEvent = await screen.findByRole('button', { name: 'New event' });
    await user.click(newEvent);
    const dialog = await screen.findByRole('dialog', { name: 'New event' });

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(newEvent).toHaveFocus();
    expect(posts(fetchMock)).toHaveLength(0);
  });
});

describe('editing an event', () => {
  it('opens pre-filled, without a seats field, and keeps Save disabled until something changes', async () => {
    const event = makeEvent();
    serveEvents({ events: [event] });
    const { user } = renderApp('/admin/events');

    const dialog = await openEdit(user);

    expect(within(dialog).getByLabelText('Event code')).toHaveValue('ROCK-1');
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Rock Night');
    expect(within(dialog).getByLabelText('Venue')).toHaveValue('City Arena');
    expect(within(dialog).getByLabelText('Category')).toHaveValue('concert');
    expect(within(dialog).getByLabelText('Price (₹)')).toHaveValue(1499.5);
    expect(within(dialog).getByLabelText('Date and time')).toHaveValue(toLocalInputValue(event.startsAt));
    expect(within(dialog).queryByLabelText('Seats')).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Save changes' })).toBeDisabled();

    fill('Name', 'Rock Night Live');

    expect(within(dialog).getByRole('button', { name: 'Save changes' })).toBeEnabled();
  });

  it('sends only the changed fields, confirms with a toast and updates the list', async () => {
    const fetchMock = serveEvents({ events: [makeEvent()] });
    const { user } = renderApp('/admin/events');
    const dialog = await openEdit(user);
    fill('Name', 'Rock Night Live');
    fill('Price (₹)', '1600');

    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText(/saved changes to rock night live/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await card('Rock Night Live')).toBeInTheDocument();
    expect(puts(fetchMock)).toEqual([expect.objectContaining({ body: { name: 'Rock Night Live', price: 1600 } })]);
  });

  it('shows an inline error and sends nothing when the start time is moved to the past', async () => {
    const fetchMock = serveEvents({ events: [makeEvent()] });
    const { user } = renderApp('/admin/events');
    const dialog = await openEdit(user);
    fill('Date and time', futureLocal(-2));

    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(await within(dialog).findByText('Must be in the future')).toBeInTheDocument();
    expect(puts(fetchMock)).toHaveLength(0);
  });

  it('flags a code that another event already uses', async () => {
    serveEvents(
      { events: [makeEvent()] },
      { update: () => jsonResponse({ error: { message: 'An event with this code already exists' } }, 409) },
    );
    const { user } = renderApp('/admin/events');
    const dialog = await openEdit(user);
    fill('Event code', 'JAZZ-1');

    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('An event with this code already exists');
    expect(within(dialog).getByText('This code is already in use')).toBeInTheDocument();
  });

  it('explains when the event was deleted while it was being edited', async () => {
    const state = { events: [makeEvent()] };
    serveEvents(state, {
      update: () => {
        state.events = [];
        return jsonResponse({ error: { message: 'Event not found' } }, 404);
      },
    });
    const { user } = renderApp('/admin/events');
    const dialog = await openEdit(user);
    fill('Name', 'Rock Night Live');

    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Event not found');
    expect(await within(dialog).findByRole('heading', { name: 'Event not found' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
  });
});
