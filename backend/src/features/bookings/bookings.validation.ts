import { z } from 'zod';

/**
 * Technical upper bound that keeps a request inside the database integer range.
 * The business rule is only "no more than the seats available", which the service enforces.
 */
export const MAX_TICKETS_PER_REQUEST = 1_000_000;

export const bookTicketsSchema = z.object({
  tickets: z.number().int().min(1).max(MAX_TICKETS_PER_REQUEST),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
