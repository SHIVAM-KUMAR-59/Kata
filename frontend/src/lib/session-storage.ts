import type { Session } from '../api/types.js';

export const SESSION_STORAGE_KEY = 'encore.session';

function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) return false;
  const { token, user } = value as { token?: unknown; user?: unknown };
  if (typeof token !== 'string' || typeof user !== 'object' || user === null) return false;
  const candidate = user as Record<string, unknown>;
  return (
    typeof candidate['id'] === 'string' &&
    typeof candidate['name'] === 'string' &&
    typeof candidate['email'] === 'string' &&
    (candidate['role'] === 'USER' || candidate['role'] === 'ADMIN')
  );
}

/** Reads the saved session. Returns null if it is missing, corrupt or the wrong shape. */
export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage can be unavailable (private mode, quota). The session then lasts until reload.
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}

export function getToken(): string | null {
  return loadSession()?.token ?? null;
}
