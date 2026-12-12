import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { loadSession } from '../../lib/session-storage.js';
import { renderApp, signIn, testAdmin } from '../../test/render-app.js';

describe('AppShell navigation', () => {
  it('offers sign in and get started when signed out', () => {
    renderApp('/login');

    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/register');
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument();
  });

  it('shows the user and the navigation links when signed in', async () => {
    signIn();
    renderApp('/');

    expect(await screen.findByRole('link', { name: 'Events' })).toHaveAttribute('href', '/');
    expect(screen.getByText('Asha Rao')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Get started' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My bookings' })).toHaveAttribute('href', '/bookings');
  });

  it('signs out and returns to the login page', async () => {
    signIn();
    const { user } = renderApp('/');

    await user.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByText(/signed out/i)).toBeInTheDocument();
    expect(loadSession()).toBeNull();
  });

  it('shows Manage events to admins', async () => {
    signIn(testAdmin);
    renderApp('/');

    expect(await screen.findByRole('link', { name: 'Manage events' })).toHaveAttribute('href', '/admin/events');
  });

  it('hides Manage events from regular users', async () => {
    signIn();
    renderApp('/');

    await screen.findByRole('link', { name: 'My bookings' });
    expect(screen.queryByRole('link', { name: 'Manage events' })).not.toBeInTheDocument();
  });
});
