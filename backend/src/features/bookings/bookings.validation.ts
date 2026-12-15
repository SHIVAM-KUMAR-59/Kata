import { z } from 'zod';

/** Per-booking ceiling; the service also enforces the user's cumulative event limit. */
export const MAX_TICKETS_PER_REQUEST = 5;

export const bookTicketsSchema = z.object({
  tickets: z.number().int().min(1).max(MAX_TICKETS_PER_REQUEST),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
