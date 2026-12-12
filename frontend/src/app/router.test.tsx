import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, signIn } from '../test/render-app.js';

describe('routing', () => {
  it('sends signed-out visitors from a protected page to the login page', async () => {
    renderApp('/');

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('sends signed-in visitors away from the register page', async () => {
    signIn();
    renderApp('/register');

    expect(await screen.findByRole('heading', { name: /welcome, asha/i })).toBeInTheDocument();
  });

  it('shows a not found page with a way back for unknown URLs', () => {
    renderApp('/definitely-not-a-page');

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to home/i })).toHaveAttribute('href', '/');
  });

  it('sends signed-out visitors from My bookings to the login page', async () => {
    renderApp('/bookings');

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('sends signed-out visitors from the admin area to the login page', async () => {
    renderApp('/admin/events');

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('titles the login page', () => {
    renderApp('/login');

    expect(document.title).toBe('Sign in · Encore');
  });

  it('titles the not-found page', () => {
    renderApp('/definitely-not-a-page');

    expect(document.title).toBe('Page not found · Encore');
  });
});
