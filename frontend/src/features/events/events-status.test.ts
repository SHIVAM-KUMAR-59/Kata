import { describe, expect, it } from 'vitest';
import { canBook, getEventStatus, LOW_SEATS_THRESHOLD } from './events-status.js';

const NOW = Date.parse('2027-03-01T12:00:00Z');
const inFuture = '2027-03-02T12:00:00Z';
const inPast = '2027-02-28T12:00:00Z';

describe('getEventStatus', () => {
  it('is available when there are plenty of seats', () => {
    expect(getEventStatus({ startsAt: inFuture, seatsAvailable: 100 }, NOW)).toBe('available');
  });

  it('is almost full at the low-seat threshold', () => {
    expect(getEventStatus({ startsAt: inFuture, seatsAvailable: LOW_SEATS_THRESHOLD }, NOW)).toBe('almost-full');
  });

  it('is still available one seat above the threshold', () => {
    expect(getEventStatus({ startsAt: inFuture, seatsAvailable: LOW_SEATS_THRESHOLD + 1 }, NOW)).toBe('available');
  });

  it('is sold out with no seats left', () => {
    expect(getEventStatus({ startsAt: inFuture, seatsAvailable: 0 }, NOW)).toBe('sold-out');
  });

  it('is started once the start time has passed', () => {
    expect(getEventStatus({ startsAt: inPast, seatsAvailable: 50 }, NOW)).toBe('started');
  });

  it('counts an event starting exactly now as started', () => {
    expect(getEventStatus({ startsAt: new Date(NOW).toISOString(), seatsAvailable: 50 }, NOW)).toBe('started');
  });

  it('reports started even when it is also sold out', () => {
    expect(getEventStatus({ startsAt: inPast, seatsAvailable: 0 }, NOW)).toBe('started');
  });
});

describe('canBook', () => {
  it('allows booking only for available and almost-full events', () => {
    expect(canBook('available')).toBe(true);
    expect(canBook('almost-full')).toBe(true);
    expect(canBook('sold-out')).toBe(false);
    expect(canBook('started')).toBe(false);
  });
});
