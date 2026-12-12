import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { EventItem } from '../../api/types.js';
import { EventCard } from './event-card.js';

const NOW = Date.parse('2027-03-01T12:00:00Z');

const baseEvent: EventItem = {
  id: 'e1',
  code: 'ROCK-1',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert',
  startsAt: '2027-03-15T19:30:00.000Z',
  price: 1499.5,
  seatsAvailable: 42,
};

function setup(overrides: Partial<EventItem> = {}, now = NOW) {
  const onBook = vi.fn();
  const event = { ...baseEvent, ...overrides };
  render(<EventCard event={event} now={now} onBook={onBook} />);
  return { onBook, event };
}

describe('EventCard', () => {
  it('shows the event details', () => {
    setup();

    expect(screen.getByRole('heading', { name: 'Rock Night' })).toBeInTheDocument();
    expect(screen.getByText('City Arena')).toBeInTheDocument();
    expect(screen.getByText('Concert')).toBeInTheDocument();
    expect(screen.getByText(/₹\s?1,499\.50/)).toBeInTheDocument();
    expect(screen.getByText('42 seats left')).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Rock Night' }).querySelector('time')).toHaveAttribute(
      'datetime',
      '2027-03-15T19:30:00.000Z',
    );
  });

  it('calls onBook with the event when Book is clicked', async () => {
    const { onBook, event } = setup();

    await userEvent.click(screen.getByRole('button', { name: 'Book' }));

    expect(onBook).toHaveBeenCalledWith(event);
  });

  it('disables the button for a sold-out event', async () => {
    const { onBook } = setup({ seatsAvailable: 0 });
    const button = screen.getByRole('button', { name: 'Sold out' });

    await userEvent.click(button);

    expect(button).toBeDisabled();
    expect(screen.getByText('No seats left')).toBeInTheDocument();
    expect(onBook).not.toHaveBeenCalled();
  });

  it('disables the button for an event that has started', async () => {
    const { onBook } = setup({}, Date.parse('2027-03-16T00:00:00Z'));
    const button = screen.getByRole('button', { name: 'Started' });

    await userEvent.click(button);

    expect(button).toBeDisabled();
    expect(screen.getByText('Event has started')).toBeInTheDocument();
    expect(onBook).not.toHaveBeenCalled();
  });

  it('flags an almost full event but keeps it bookable', () => {
    setup({ seatsAvailable: 4 });

    expect(screen.getByText('Almost full')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Book' })).toBeEnabled();
  });

  it('uses the singular for one seat', () => {
    setup({ seatsAvailable: 1 });

    expect(screen.getByText('1 seat left')).toBeInTheDocument();
  });
});
