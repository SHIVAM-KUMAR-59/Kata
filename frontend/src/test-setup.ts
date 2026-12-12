import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

// Tests must never reach a real server. A running dev backend would answer the fake test token
// with 401 and sign the test user out. Tests that need a response call mockFetch themselves.
beforeEach(() => {
  document.title = 'Encore';
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new TypeError('Unmocked fetch call in a test');
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  localStorage.clear();
});
