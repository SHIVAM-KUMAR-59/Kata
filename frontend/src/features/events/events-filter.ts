/** Every filter is kept as a string, exactly as it sits in an input box or in the URL. */
export interface EventFilters {
  name: string;
  venue: string;
  category: string;
  /** YYYY-MM-DD */
  from: string;
  /** YYYY-MM-DD */
  to: string;
  minPrice: string;
  maxPrice: string;
}

export type FilterField = keyof EventFilters;
export type FilterErrors = Partial<Record<FilterField, string>>;

export const EMPTY_FILTERS: EventFilters = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
};

/** Fixed order, so the URL and the request always list parameters the same way. */
const FIELDS: readonly FilterField[] = ['name', 'venue', 'category', 'from', 'to', 'minPrice', 'maxPrice'];
const MAX_TEXT_LENGTH = 150;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function cleanText(value: string): string {
  return value.trim().slice(0, MAX_TEXT_LENGTH);
}

function cleanDate(value: string): string {
  const date = value.trim();
  return DATE_PATTERN.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) ? date : '';
}

function cleanPrice(value: string): string {
  const price = value.trim();
  if (price === '') return '';
  const amount = Number(price);
  return Number.isFinite(amount) && amount >= 0 ? price : '';
}

/** Trims text and blanks out values the API would reject, so they are never sent. */
export function normalizeFilters(filters: EventFilters): EventFilters {
  return {
    name: cleanText(filters.name),
    venue: cleanText(filters.venue),
    category: cleanText(filters.category),
    from: cleanDate(filters.from),
    to: cleanDate(filters.to),
    minPrice: cleanPrice(filters.minPrice),
    maxPrice: cleanPrice(filters.maxPrice),
  };
}

export function filtersFromParams(params: URLSearchParams): EventFilters {
  return normalizeFilters({
    name: params.get('name') ?? '',
    venue: params.get('venue') ?? '',
    category: params.get('category') ?? '',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    minPrice: params.get('minPrice') ?? '',
    maxPrice: params.get('maxPrice') ?? '',
  });
}

/** Only filters with a usable value are included. The API rejects empty ones. */
export function filtersToParams(filters: EventFilters): URLSearchParams {
  const clean = normalizeFilters(filters);
  const params = new URLSearchParams();
  for (const field of FIELDS) {
    if (clean[field]) params.set(field, clean[field]);
  }
  return params;
}

/** `/events` with no filters, otherwise `/events/search?...`. */
export function buildEventsPath(filters: EventFilters): string {
  const query = filtersToParams(filters).toString();
  return query ? `/events/search?${query}` : '/events';
}

export function activeFilterCount(filters: EventFilters): number {
  const clean = normalizeFilters(filters);
  return FIELDS.filter((field) => clean[field] !== '').length;
}

function priceError(value: string): string | undefined {
  const text = value.trim();
  if (text === '') return undefined;
  const amount = Number(text);
  if (!Number.isFinite(amount)) return 'Enter a valid amount';
  if (amount < 0) return 'Must be 0 or more';
  return undefined;
}

/** Problems with the raw input. The key is the field that should show the message. */
export function validateFilters(filters: EventFilters): FilterErrors {
  const errors: FilterErrors = {};

  const minError = priceError(filters.minPrice);
  const maxError = priceError(filters.maxPrice);
  if (minError) errors.minPrice = minError;
  if (maxError) errors.maxPrice = maxError;

  if (!minError && !maxError && filters.minPrice.trim() && filters.maxPrice.trim()) {
    if (Number(filters.minPrice) > Number(filters.maxPrice)) errors.minPrice = 'Must not exceed the max price';
  }

  const from = cleanDate(filters.from);
  const to = cleanDate(filters.to);
  if (from && to && from > to) errors.from = 'Must be on or before the end date';

  return errors;
}
