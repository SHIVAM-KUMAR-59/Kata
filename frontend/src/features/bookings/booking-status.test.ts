import { describe, expect, it } from 'vitest';
import { canCancelBooking, getBookingDisplayStatus } from './booking-status.js';

const NOW = Date.parse('2027-03-01T12:00:00Z');
const upcoming = '2027-03-02T12:00:00Z';
const started = '2027-02-28T12:00:00Z';

function make(
  overrides: { status?: 'CONFIRMED' | 'CANCELLED'; canCancel?: boolean; startsAt?: string } = {},
): Parameters<typeof canCancelBooking>[0] {
  return {
    status: overrides.status ?? 'CONFIRMED',
    canCancel: overrides.canCancel ?? true,
    event: { startsAt: overrides.startsAt ?? upcoming },
  };
}

describe('getBookingDisplayStatus', () => {
  it('is confirmed for an active booking on an upcoming event', () => {
    expect(getBookingDisplayStatus(make(), NOW)).toBe('confirmed');
  });

  it('is cancelled for a cancelled booking', () => {
    expect(getBookingDisplayStatus(make({ status: 'CANCELLED', canCancel: false }), NOW)).toBe('cancelled');
  });

  it('is past once the event has started', () => {
    expect(getBookingDisplayStatus(make({ startsAt: started }), NOW)).toBe('past');
  });

  it('stays cancelled even after the event has started', () => {
    expect(getBookingDisplayStatus(make({ status: 'CANCELLED', startsAt: started }), NOW)).toBe('cancelled');
  });
});

describe('canCancelBooking', () => {
  it('allows a confirmed booking on an upcoming event', () => {
    expect(canCancelBooking(make(), NOW)).toBe(true);
  });

  it('refuses a cancelled booking', () => {
    expect(canCancelBooking(make({ status: 'CANCELLED' }), NOW)).toBe(false);
  });

  it('refuses once the event has started, even if the server said it was allowed', () => {
    expect(canCancelBooking(make({ canCancel: true, startsAt: started }), NOW)).toBe(false);
  });

  it('refuses when the server says it cannot be cancelled', () => {
    expect(canCancelBooking(make({ canCancel: false }), NOW)).toBe(false);
  });
});
