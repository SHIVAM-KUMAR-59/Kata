import { z } from 'zod';

export const MAX_TICKETS_PER_BOOKING = 10;

export const bookTicketsSchema = z.object({
  tickets: z.number().int().min(1).max(MAX_TICKETS_PER_BOOKING),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
