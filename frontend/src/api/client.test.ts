import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearSession, saveSession } from '../lib/session-storage.js';
import { jsonResponse, lastRequest, mockFetch } from '../test/fetch-mock.js';
import { api, ApiError, setUnauthorizedHandler } from './client.js';

const session = {
  token: 'tok-123',
  user: { id: 'u1', name: 'Asha', email: 'a@x.com', role: 'USER' as const, createdAt: '2026-01-01T00:00:00.000Z' },
};

afterEach(() => {
  clearSession();
  setUnauthorizedHandler(null);
});

describe('api client', () => {
  it('sends JSON headers and no Authorization header when signed out', async () => {
    const fetchMock = mockFetch(() => jsonResponse({ events: [] }));

    await api.get('/events');

    const request = lastRequest(fetchMock);
    expect(request.url).toMatch(/\/events$/);
    expect(request.method).toBe('GET');
    expect(request.headers['Content-Type']).toBe('application/json');
    expect(request.headers['Authorization']).toBeUndefined();
  });

  it('attaches the bearer token when a session exists', async () => {
    saveSession(session);
    const fetchMock = mockFetch(() => jsonResponse({ events: [] }));

    await api.get('/events');

    expect(lastRequest(fetchMock).headers['Authorization']).toBe('Bearer tok-123');
  });

  it('does not attach the token to /auth requests', async () => {
    saveSession(session);
    const fetchMock = mockFetch(() => jsonResponse({}));

    await api.post('/auth/login', { email: 'a@x.com', password: 'x' });

    expect(lastRequest(fetchMock).headers['Authorization']).toBeUndefined();
  });

  it('sends the body as JSON on POST', async () => {
    const fetchMock = mockFetch(() => jsonResponse({}, 201));

    await api.post('/events/1/book', { tickets: 2 });

    expect(lastRequest(fetchMock)).toMatchObject({ method: 'POST', body: { tickets: 2 } });
  });

  it('returns undefined for 204 responses', async () => {
    mockFetch(() => jsonResponse(null, 204));

    await expect(api.delete('/events/1')).resolves.toBeUndefined();
  });

  it('throws an ApiError carrying the server message and status', async () => {
    mockFetch(() => jsonResponse({ error: { message: 'Event not found' } }, 404));

    const error = await api.get('/events/x').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, message: 'Event not found' });
  });

  it('falls back to a generic message when the error body is not JSON', async () => {
    mockFetch(() => new Response('boom', { status: 500 }));

    const error = await api.get('/events').catch((e: unknown) => e);

    expect(error).toMatchObject({ status: 500, message: 'Request failed (500)' });
  });

  it('turns a network failure into a friendly ApiError with status 0', async () => {
    mockFetch(() => {
      throw new TypeError('Failed to fetch');
    });

    const error = await api.get('/events').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0 });
    expect((error as ApiError).message).toMatch(/unable to reach the server/i);
  });

  it('calls the unauthorized handler on 401 when a token was sent', async () => {
    saveSession(session);
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    mockFetch(() => jsonResponse({ error: { message: 'Invalid or expired token' } }, 401));

    await api.get('/events').catch(() => undefined);

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('does not call the unauthorized handler on 401 when no token was sent', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    mockFetch(() => jsonResponse({ error: { message: 'Invalid email or password' } }, 401));

    await api.post('/auth/login', {}).catch(() => undefined);

    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
