import { z } from 'zod';

const isoDate = z.iso.datetime({ offset: true }).transform((value) => new Date(value));
const futureDate = isoDate.refine((date) => date.getTime() > Date.now(), 'must be in the future');

const hasAtMostTwoDecimals = (value: number): boolean => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

export const createEventSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,20}$/, 'must be 3-20 letters, digits or hyphens'),
  name: z.string().trim().min(1).max(150),
  venue: z.string().trim().min(1).max(150),
  category: z.string().trim().toLowerCase().min(1).max(50),
  startsAt: futureDate,
  price: z.number().min(0).max(1_000_000).refine(hasAtMostTwoDecimals, 'must have at most 2 decimal places'),
  seatsAvailable: z.number().int().min(0).max(1_000_000),
});

// Seats are changed through bookings and add-seats, never through a plain update.
// Unknown keys (including seatsAvailable) are stripped by zod.
export const updateEventSchema = createEventSchema
  .omit({ seatsAvailable: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'at least one field is required');

export const idParamSchema = z.object({ id: z.string().min(1) });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;

/** `YYYY-MM-DD` or a full ISO datetime. A date-only value covers the start or end of that UTC day. */
const queryDate = (boundary: 'start' | 'end') =>
  z.union([z.iso.date(), z.iso.datetime({ offset: true })]).transform((value) => {
    if (value.length > 10) return new Date(value);
    return new Date(`${value}T${boundary === 'start' ? '00:00:00.000' : '23:59:59.999'}Z`);
  });

const searchText = z.string().trim().min(1).max(150);
const searchPrice = z.string().trim().min(1).transform(Number).pipe(z.number().min(0));

export const searchEventsSchema = z
  .object({
    name: searchText.optional(),
    venue: searchText.optional(),
    category: searchText.optional(),
    from: queryDate('start').optional(),
    to: queryDate('end').optional(),
    minPrice: searchPrice.optional(),
    maxPrice: searchPrice.optional(),
  })
  .refine(
    (q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice,
    { message: 'must not be greater than maxPrice', path: ['minPrice'] },
  )
  .refine((q) => !q.from || !q.to || q.from.getTime() <= q.to.getTime(), {
    message: 'must not be after "to"',
    path: ['from'],
  });

export type SearchEventsInput = z.infer<typeof searchEventsSchema>;

export const MAX_SEATS_PER_ADDITION = 10_000;

export const addSeatsSchema = z.object({
  seats: z.number().int().min(1).max(MAX_SEATS_PER_ADDITION),
});
