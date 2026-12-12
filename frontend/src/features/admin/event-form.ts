import type { EventItem } from '../../api/types.js';

export type EventFormField = 'code' | 'name' | 'venue' | 'category' | 'startsAt' | 'price' | 'seatsAvailable';
/** Every field is kept as text, exactly as typed. */
export type EventFormValues = Record<EventFormField, string>;
export type EventFormErrors = Partial<Record<EventFormField, string>>;

export const EMPTY_EVENT_FORM: EventFormValues = {
  code: '',
  name: '',
  venue: '',
  category: '',
  startsAt: '',
  price: '',
  seatsAvailable: '',
};

/** The fields the API accepts when updating an event (seats are changed separately). */
export interface EventPayload {
  code: string;
  name: string;
  venue: string;
  category: string;
  /** ISO 8601, UTC */
  startsAt: string;
  price: number;
}

export interface CreateEventPayload extends EventPayload {
  seatsAvailable: number;
}

// These limits mirror the API's validation (events.validation.ts in the backend).
const CODE_PATTERN = /^[A-Z0-9-]{3,20}$/;
const PRICE_PATTERN = /^\d+(\.\d{1,2})?$/;
const WHOLE_NUMBER = /^\d+$/;
const MAX_PRICE = 1_000_000;
const MAX_SEATS = 1_000_000;
const MAX_NAME = 150;
const MAX_VENUE = 150;
const MAX_CATEGORY = 50;

const pad = (value: number) => String(value).padStart(2, '0');

/** ISO timestamp to the `YYYY-MM-DDTHH:mm` text a datetime-local input uses, in the viewer's time zone. */
export function toLocalInputValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** A datetime-local value (read in the viewer's time zone) to an ISO UTC timestamp. Empty if invalid. */
export function fromLocalInputValue(local: string): string {
  const date = new Date(local);
  return local && !Number.isNaN(date.getTime()) ? date.toISOString() : '';
}

export function normalizeEventCode(code: string): string {
  return code.trim().toUpperCase();
}

export function eventToFormValues(event: EventItem): EventFormValues {
  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: toLocalInputValue(event.startsAt),
    price: String(event.price),
    seatsAvailable: String(event.seatsAvailable),
  };
}

interface ValidateOptions {
  /** Pass the values the form started with when editing. Seats are then skipped, and an unchanged start time is not re-checked. */
  initial?: EventFormValues | undefined;
  now?: number | undefined;
}

export function validateEventForm(values: EventFormValues, options: ValidateOptions = {}): EventFormErrors {
  const { initial } = options;
  const now = options.now ?? Date.now();
  const errors: EventFormErrors = {};

  const code = normalizeEventCode(values.code);
  if (!code) errors.code = 'Enter an event code';
  else if (!CODE_PATTERN.test(code)) errors.code = 'Use 3 to 20 letters, digits or hyphens';

  const name = values.name.trim();
  if (!name) errors.name = 'Enter a name';
  else if (name.length > MAX_NAME) errors.name = `Name must be ${MAX_NAME} characters or fewer`;

  const venue = values.venue.trim();
  if (!venue) errors.venue = 'Enter a venue';
  else if (venue.length > MAX_VENUE) errors.venue = `Venue must be ${MAX_VENUE} characters or fewer`;

  const category = values.category.trim();
  if (!category) errors.category = 'Enter a category';
  else if (category.length > MAX_CATEGORY) errors.category = `Category must be ${MAX_CATEGORY} characters or fewer`;

  if (!values.startsAt) errors.startsAt = 'Choose a date and time';
  else if (!fromLocalInputValue(values.startsAt)) errors.startsAt = 'Enter a valid date and time';
  else if ((!initial || values.startsAt !== initial.startsAt) && new Date(values.startsAt).getTime() <= now) {
    errors.startsAt = 'Must be in the future';
  }

  const price = values.price.trim();
  if (!price) errors.price = 'Enter a price';
  else if (!PRICE_PATTERN.test(price)) errors.price = 'Use an amount with at most 2 decimals';
  else if (Number(price) > MAX_PRICE) errors.price = `Must be ${MAX_PRICE} or less`;

  if (!initial) {
    const seats = values.seatsAvailable.trim();
    if (!seats) errors.seatsAvailable = 'Enter the number of seats';
    else if (!WHOLE_NUMBER.test(seats)) errors.seatsAvailable = 'Use a whole number';
    else if (Number(seats) > MAX_SEATS) errors.seatsAvailable = `Must be ${MAX_SEATS} or less`;
  }

  return errors;
}

/** The request body for a new event. Call only after validation passes. */
export function buildCreatePayload(values: EventFormValues): CreateEventPayload {
  return {
    code: normalizeEventCode(values.code),
    name: values.name.trim(),
    venue: values.venue.trim(),
    category: values.category.trim().toLowerCase(),
    startsAt: fromLocalInputValue(values.startsAt),
    price: Number(values.price.trim()),
    seatsAvailable: Number(values.seatsAvailable.trim()),
  };
}

/** Only what changed since the form opened, so untouched fields are never re-validated by the API. */
export function buildUpdatePayload(values: EventFormValues, initial: EventFormValues): Partial<EventPayload> {
  const changes: Partial<EventPayload> = {};

  const code = normalizeEventCode(values.code);
  if (code !== normalizeEventCode(initial.code)) changes.code = code;

  const name = values.name.trim();
  if (name !== initial.name.trim()) changes.name = name;

  const venue = values.venue.trim();
  if (venue !== initial.venue.trim()) changes.venue = venue;

  const category = values.category.trim().toLowerCase();
  if (category !== initial.category.trim().toLowerCase()) changes.category = category;

  if (values.startsAt !== initial.startsAt) changes.startsAt = fromLocalInputValue(values.startsAt);

  const price = Number(values.price.trim());
  if (price !== Number(initial.price)) changes.price = price;

  return changes;
}
