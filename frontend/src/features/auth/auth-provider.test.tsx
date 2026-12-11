import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { api } from '../../api/client.js';
import { Providers } from '../../app/providers.js';
import { jsonResponse, mockFetch } from '../../test/fetch-mock.js';
import { signIn } from '../../test/render-app.js';
import { useAuth } from './auth-context.js';

function Probe() {
  const { user } = useAuth();
  return (
    <div>
      <p>{user ? `signed in as ${user.name}` : 'signed out'}</p>
      <button onClick={() => void api.get('/events').catch(() => undefined)}>call api</button>
    </div>
  );
}

const setup = () =>
  render(
    <Providers>
      <Probe />
    </Providers>,
  );

describe('AuthProvider', () => {
  it('restores a saved session on load', () => {
    signIn();
    setup();

    expect(screen.getByText('signed in as Asha Rao')).toBeInTheDocument();
  });

  it('signs the user out and explains why when the API says the token is invalid', async () => {
    signIn();
    mockFetch(() => jsonResponse({ error: { message: 'Invalid or expired token' } }, 401));
    setup();

    await userEvent.click(screen.getByText('call api'));

    expect(await screen.findByText('signed out')).toBeInTheDocument();
    expect(screen.getByText(/your session has expired/i)).toBeInTheDocument();
  });
});
