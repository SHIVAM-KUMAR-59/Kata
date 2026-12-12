/** Same limit as the API (MAX_SEATS_PER_ADDITION in the backend). */
export const MAX_SEATS_PER_ADDITION = 10_000;

/** Returns a message when `value` is not a whole number from 1 to 10000, otherwise undefined. */
export function validateSeatsToAdd(value: string): string | undefined {
  const text = value.trim();
  if (!text) return 'Enter how many seats to add';
  if (!/^\d+$/.test(text) || Number(text) < 1) return 'Use a whole number of 1 or more';
  if (Number(text) > MAX_SEATS_PER_ADDITION) return `Add at most ${MAX_SEATS_PER_ADDITION} at a time`;
  return undefined;
}
