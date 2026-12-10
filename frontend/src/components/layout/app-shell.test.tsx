import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './app-shell.js';

 describe('AppShell', () => {
  it('renders a shared header and its child route', () => {
    render(
      <MemoryRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<p>Route content</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Event Ticket Booking' })).toBeTruthy();
    expect(screen.getByText('Route content')).toBeTruthy();
  });
});
