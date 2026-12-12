/** Checkout convenience limit for the web app. The API itself only requires "no more than the seats available". */
export const MAX_TICKETS_PER_BOOKING = 10;

/** The most tickets one booking can take given the seats left (0 when sold out). */
export function maxTicketsFor(seatsAvailable: number): number {
  return Math.max(0, Math.min(MAX_TICKETS_PER_BOOKING, Math.floor(seatsAvailable)));
}

/** Forces a chosen ticket count into the allowed range. Returns 0 when no seats are left. */
export function clampTickets(chosen: number, seatsAvailable: number): number {
  return Math.min(Math.max(1, Math.floor(chosen)), maxTicketsFor(seatsAvailable));
}

/** Price times tickets, calculated in whole cents so 0.1 x 3 is 0.3 and not 0.30000000000000004. */
export function calculateTotal(price: number, tickets: number): number {
  return (Math.round(price * 100) * tickets) / 100;
}
