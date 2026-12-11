import { describe, expect, it } from 'vitest';
import { clearSession, getToken, loadSession, saveSession, SESSION_STORAGE_KEY } from './session-storage.js';

const session = {
  token: 'tok-123',
  user: { id: 'u1', name: 'Asha', email: 'a@x.com', role: 'USER' as const, createdAt: '2026-01-01T00:00:00.000Z' },
};

describe('session storage', () => {
  it('round-trips a session', () => {
    saveSession(session);

    expect(loadSession()).toEqual(session);
    expect(getToken()).toBe('tok-123');
  });

  it('returns null when nothing is stored', () => {
    expect(loadSession()).toBeNull();
    expect(getToken()).toBeNull();
  });

  it('ignores corrupt JSON', () => {
    localStorage.setItem(SESSION_STORAGE_KEY, '{not json');

    expect(loadSession()).toBeNull();
  });

  it('ignores data with the wrong shape', () => {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ token: 42 }));

    expect(loadSession()).toBeNull();
  });

  it('clears the session', () => {
    saveSession(session);
    clearSession();

    expect(loadSession()).toBeNull();
  });
});
