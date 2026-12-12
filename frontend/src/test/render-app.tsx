import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import type { AuthUser } from '../api/types.js';
import { Providers } from '../app/Providers.js';
import { routes } from '../app/routes.js';
import { createQueryClient } from '../lib/query-client.js';
import { saveSession } from '../lib/session-storage.js';

export const testUser: AuthUser = {
  id: 'user-1',
  name: 'Asha Rao',
  email: 'asha@example.com',
  role: 'USER',
  createdAt: '2026-01-01T00:00:00.000Z',
};

export const testAdmin: AuthUser = {
  ...testUser,
  id: 'admin-1',
  name: 'Root Admin',
  email: 'admin@example.com',
  role: 'ADMIN',
};

/** Pretends the user is already signed in (call before renderApp). */
export function signIn(user: AuthUser = testUser): void {
  saveSession({ token: 'test-token', user });
}

/** Renders the whole app (providers, shell and routes) at `initialPath`. Automatic retries are off. */
export function renderApp(initialPath = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [initialPath] });
  const user = userEvent.setup();
  render(
    <Providers queryClient={createQueryClient(false)}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { router, user };
}
