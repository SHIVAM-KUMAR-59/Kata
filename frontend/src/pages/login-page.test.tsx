import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { loadSession } from '../lib/session-storage.js';
import { jsonResponse, mockFetch, requestsTo } from '../test/fetch-mock.js';
import { renderApp, signIn, testUser } from '../test/render-app.js';

const loginResponse = { token: 'jwt-token', user: testUser };

async function fillAndSubmit(user: ReturnType<typeof renderApp>['user']) {
  await user.type(screen.getByLabelText('Email'), 'asha@example.com');
  await user.type(screen.getByLabelText('Password'), 'Password123');
  await user.click(screen.getByRole('button', { name: /^sign in|signing in/i }));
}

describe('LoginPage', () => {
  it('renders the form with a link to register', () => {
    renderApp('/login');

    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute('href', '/register');
  });

  it('shows inline errors and does not call the API when the form is empty', async () => {
    const fetchMock = mockFetch(() => jsonResponse({}));
    const { user } = renderApp('/login');

    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(screen.getByText('Enter your email address')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('signs in, stores the session and lands on the home page', async () => {
    const fetchMock = mockFetch((url) =>
      url.endsWith('/auth/login') ? jsonResponse(loginResponse) : jsonResponse({ events: [] }),
    );
    const { user } = renderApp('/login');

    await fillAndSubmit(user);

    expect(await screen.findByRole('heading', { name: /welcome, asha/i })).toBeInTheDocument();
    expect(screen.getByText(/welcome back, asha/i)).toBeInTheDocument();
    expect(requestsTo(fetchMock, /\/auth\/login$/)).toEqual([
      expect.objectContaining({ method: 'POST', body: { email: 'asha@example.com', password: 'Password123' } }),
    ]);
    expect(loadSession()?.token).toBe('jwt-token');
  });

  it('shows the server error in a toast and keeps the form usable', async () => {
    mockFetch(() => jsonResponse({ error: { message: 'Invalid email or password' } }, 401));
    const { user } = renderApp('/login');

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('shows a loading state while the request is in flight', async () => {
    let release!: (response: Response) => void;
    mockFetch(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    const { user } = renderApp('/login');

    await fillAndSubmit(user);

    expect(await screen.findByRole('button', { name: /signing in/i })).toBeDisabled();

    release(jsonResponse(loginResponse));
    expect(await screen.findByRole('heading', { name: /welcome, asha/i })).toBeInTheDocument();
  });

  it('shows a friendly toast when the server is unreachable', async () => {
    mockFetch(() => {
      throw new TypeError('Failed to fetch');
    });
    const { user } = renderApp('/login');

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to reach the server/i);
  });

  it('redirects signed-in users away from the login page', async () => {
    signIn();
    renderApp('/login');

    expect(await screen.findByRole('heading', { name: /welcome, asha/i })).toBeInTheDocument();
  });
});
