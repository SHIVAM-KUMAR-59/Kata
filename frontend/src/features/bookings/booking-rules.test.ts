import { describe, expect, it } from 'vitest';
import { calculateTotal, clampTickets, MAX_TICKETS_PER_BOOKING } from './booking-rules.js';

describe('calculateTotal', () => {
  it('multiplies the price by the number of tickets', () => {
    expect(calculateTotal(500, 2)).toBe(1000);
    expect(calculateTotal(1499.5, 2)).toBe(2999);
  });

  it('does not drift like floating point arithmetic does', () => {
    expect(0.1 * 3).not.toBe(0.3); // the problem being avoided
    expect(calculateTotal(0.1, 3)).toBe(0.3);
    expect(calculateTotal(10.1, 3)).toBe(30.3);
    expect(calculateTotal(19.99, 3)).toBe(59.97);
  });

  it('is zero for a free event', () => {
    expect(calculateTotal(0, 5)).toBe(0);
  });
});

describe('clampTickets', () => {
  it('keeps a valid choice', () => {
    expect(clampTickets(3, 50)).toBe(3);
  });

  it('raises anything below one to one', () => {
    expect(clampTickets(0, 50)).toBe(1);
    expect(clampTickets(-4, 50)).toBe(1);
  });

  it('caps at the per-booking limit', () => {
    expect(clampTickets(99, 500)).toBe(MAX_TICKETS_PER_BOOKING);
  });

  it('caps at the seats left', () => {
    expect(clampTickets(6, 2)).toBe(2);
  });

  it('is zero when no seats are left', () => {
    expect(clampTickets(1, 0)).toBe(0);
  });
});
