import { describe, expect, it } from 'vitest';
import { validateSeatsToAdd } from './seats-rules.js';

describe('validateSeatsToAdd', () => {
  it('accepts whole numbers from 1 to 10000', () => {
    for (const value of ['1', '50', ' 10000 ']) {
      expect(validateSeatsToAdd(value)).toBeUndefined();
    }
  });

  it.each([
    ['', 'Enter how many seats to add'],
    ['   ', 'Enter how many seats to add'],
    ['0', 'Use a whole number of 1 or more'],
    ['-5', 'Use a whole number of 1 or more'],
    ['2.5', 'Use a whole number of 1 or more'],
    ['abc', 'Use a whole number of 1 or more'],
    ['10001', 'Add at most 10000 at a time'],
  ])('rejects "%s"', (value, message) => {
    expect(validateSeatsToAdd(value)).toBe(message);
  });
});
