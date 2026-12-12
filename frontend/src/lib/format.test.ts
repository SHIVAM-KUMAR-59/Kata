import { describe, expect, it } from 'vitest';
import { capitalize, firstName, formatDateTime, formatPrice } from './format.js';

describe('formatPrice', () => {
  it('shows Free for zero', () => {
    expect(formatPrice(0)).toBe('Free');
  });

  it('omits decimals for whole amounts', () => {
    expect(formatPrice(500)).toMatch(/^₹\s?500$/);
  });

  it('shows two decimals for fractional amounts', () => {
    expect(formatPrice(1499.5)).toMatch(/^₹\s?1,499\.50$/);
  });

  it('uses Indian digit grouping', () => {
    expect(formatPrice(1000000)).toMatch(/10,00,000/);
  });
});

describe('capitalize', () => {
  it('uppercases the first letter and handles empty text', () => {
    expect(capitalize('concert')).toBe('Concert');
    expect(capitalize('')).toBe('');
  });
});

describe('firstName', () => {
  it('returns the first word of a name', () => {
    expect(firstName('Asha Rao')).toBe('Asha');
    expect(firstName('  Asha  ')).toBe('Asha');
  });
});

describe('formatDateTime', () => {
  it('shows a readable date and time including the year', () => {
    expect(formatDateTime('2027-03-15T19:30:00.000Z')).toMatch(/2027/);
  });
});
