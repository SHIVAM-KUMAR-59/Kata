import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { jsonResponse, mockFetch, requestsTo } from '../test/fetch-mock.js';
import { renderApp, testUser } from '../test/render-app.js';

async function fill(user: ReturnType<typeof renderApp>['user'], password = 'Password123') {
  await user.type(screen.getByLabelText('Name'), 'Asha Rao');
  await user.type(screen.getByLabelText('Email'), 'asha@example.com');
  await user.type(screen.getByLabelText('Password'), password);
}

describe('RegisterPage', () => {
  it('renders the form with a link back to sign in', () => {
    renderApp('/register');

    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in instead' })).toHaveAttribute('href', '/login');
  });

  it('validates inline without calling the API', async () => {
    const fetchMock = mockFetch(() => jsonResponse({}));
    const { user } = renderApp('/register');

    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByText('Enter your name')).toBeInTheDocument();
    expect(screen.getByText('Enter your email address')).toBeInTheDocument();
    expect(screen.getByText('Choose a password')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Password'), 'short');
    expect(screen.getByText('Use at least 8 characters')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('registers, signs in and lands on the home page', async () => {
    const fetchMock = mockFetch((url) => {
      if (url.endsWith('/auth/register')) return jsonResponse({ user: testUser }, 201);
      if (url.endsWith('/auth/login')) return jsonResponse({ token: 'jwt-token', user: testUser });
      return jsonResponse({ events: [] });
    });
    const { user } = renderApp('/register');

    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: /welcome, asha/i })).toBeInTheDocument();
    expect(screen.getByText(/account created/i)).toBeInTheDocument();
    expect(requestsTo(fetchMock, /\/auth\//).map((request) => request.url)).toEqual([
      expect.stringMatching(/\/auth\/register$/),
      expect.stringMatching(/\/auth\/login$/),
    ]);
  });

  it('shows a toast for a duplicate email and stays on the page', async () => {
    const fetchMock = mockFetch(() =>
      jsonResponse({ error: { message: 'An account with this email already exists' } }, 409),
    );
    const { user } = renderApp('/register');

    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('An account with this email already exists');
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
