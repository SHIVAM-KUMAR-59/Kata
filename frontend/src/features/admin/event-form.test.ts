import { describe, expect, it } from 'vitest';
import { DAY, makeEvent } from '../../test/factories.js';
import {
  buildCreatePayload,
  buildUpdatePayload,
  eventToFormValues,
  fromLocalInputValue,
  toLocalInputValue,
  validateEventForm,
  type EventFormValues,
} from './event-form.js';

const NOW = Date.parse('2027-03-01T12:00:00Z');
const localAt = (offsetMs: number) => toLocalInputValue(new Date(NOW + offsetMs).toISOString());

const valid: EventFormValues = {
  code: 'ROCK-2027',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert',
  startsAt: localAt(DAY),
  price: '1499.50',
  seatsAvailable: '200',
};
const check = (patch: Partial<EventFormValues>) => validateEventForm({ ...valid, ...patch }, { now: NOW });

describe('local date and time conversion', () => {
  it('round-trips a local date and time through ISO', () => {
    const iso = new Date(2027, 2, 15, 19, 30).toISOString();

    expect(toLocalInputValue(iso)).toBe('2027-03-15T19:30');
    expect(fromLocalInputValue('2027-03-15T19:30')).toBe(iso);
  });

  it('gives an empty string for anything that is not a date', () => {
    expect(toLocalInputValue('nonsense')).toBe('');
    expect(fromLocalInputValue('nonsense')).toBe('');
    expect(fromLocalInputValue('')).toBe('');
  });

  it('turns an event into form text', () => {
    const event = makeEvent({ price: 1499.5, seatsAvailable: 42, startsAt: new Date(2027, 2, 15, 19, 30).toISOString() });

    expect(eventToFormValues(event)).toEqual({
      code: 'ROCK-1',
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'concert',
      startsAt: '2027-03-15T19:30',
      price: '1499.5',
      seatsAvailable: '42',
    });
  });
});

describe('validateEventForm (new event)', () => {
  it('accepts valid values', () => {
    expect(check({})).toEqual({});
  });

  it('requires every field', () => {
    const empty = { code: '', name: '', venue: '', category: '', startsAt: '', price: '', seatsAvailable: '' };

    expect(validateEventForm(empty, { now: NOW })).toEqual({
      code: 'Enter an event code',
      name: 'Enter a name',
      venue: 'Enter a venue',
      category: 'Enter a category',
      startsAt: 'Choose a date and time',
      price: 'Enter a price',
      seatsAvailable: 'Enter the number of seats',
    });
  });

  it.each([['ab'], ['rock 2027'], ['rock_2027'], ['A'.repeat(21)]])('rejects the code "%s"', (code) => {
    expect(check({ code }).code).toBe('Use 3 to 20 letters, digits or hyphens');
  });

  it('accepts a lowercase code with spaces around it, because it is normalized first', () => {
    expect(check({ code: ' rock-2027 ' }).code).toBeUndefined();
  });

  it('limits the length of name, venue and category', () => {
    expect(check({ name: 'a'.repeat(151), venue: 'a'.repeat(151), category: 'a'.repeat(51) })).toEqual({
      name: 'Name must be 150 characters or fewer',
      venue: 'Venue must be 150 characters or fewer',
      category: 'Category must be 50 characters or fewer',
    });
  });

  it.each([['10.123'], ['-5'], ['1e3'], ['abc']])('rejects the price "%s"', (price) => {
    expect(check({ price }).price).toBe('Use an amount with at most 2 decimals');
  });

  it('rejects a price above the limit', () => {
    expect(check({ price: '1000001' }).price).toBe('Must be 1000000 or less');
  });

  it('accepts free, whole, one-decimal and two-decimal prices up to the limit', () => {
    for (const price of ['0', '10', '10.5', '10.50', '999999.99', '1000000']) {
      expect(check({ price }).price).toBeUndefined();
    }
  });

  it.each([['1.5'], ['-1'], ['abc']])('rejects the seat count "%s"', (seatsAvailable) => {
    expect(check({ seatsAvailable }).seatsAvailable).toBe('Use a whole number');
  });

  it('rejects more seats than the limit', () => {
    expect(check({ seatsAvailable: '1000001' }).seatsAvailable).toBe('Must be 1000000 or less');
  });

  it('accepts zero seats', () => {
    expect(check({ seatsAvailable: '0' }).seatsAvailable).toBeUndefined();
  });

  it('rejects a start time in the past', () => {
    expect(check({ startsAt: localAt(-DAY) }).startsAt).toBe('Must be in the future');
  });

  it('rejects a start time that is not a date', () => {
    expect(check({ startsAt: 'not-a-date' }).startsAt).toBe('Enter a valid date and time');
  });
});

describe('validateEventForm (editing)', () => {
  const initial = { ...valid, startsAt: localAt(-DAY) }; // an event that has already started
  const checkEdit = (patch: Partial<EventFormValues>) => validateEventForm({ ...initial, ...patch }, { initial, now: NOW });

  it('does not complain about an unchanged start time, even one that has passed', () => {
    expect(checkEdit({}).startsAt).toBeUndefined();
  });

  it('complains when the start time is changed to the past', () => {
    expect(checkEdit({ startsAt: localAt(-2 * DAY) }).startsAt).toBe('Must be in the future');
  });

  it('does not check seats, which cannot be edited', () => {
    expect(checkEdit({ seatsAvailable: '' }).seatsAvailable).toBeUndefined();
  });

  it('still requires a name', () => {
    expect(checkEdit({ name: '  ' }).name).toBe('Enter a name');
  });
});

describe('buildCreatePayload', () => {
  it('builds the request body with normalized values and real numbers', () => {
    const payload = buildCreatePayload({ ...valid, code: ' rock-2027 ', name: ' Rock Night ', category: 'Concert' });

    expect(payload).toEqual({
      code: 'ROCK-2027',
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'concert',
      startsAt: fromLocalInputValue(valid.startsAt),
      price: 1499.5,
      seatsAvailable: 200,
    });
  });
});

describe('buildUpdatePayload', () => {
  const initial = eventToFormValues(makeEvent());

  it('includes only the fields that changed', () => {
    expect(buildUpdatePayload({ ...initial, name: ' Rock Night Live ', price: '1600' }, initial)).toEqual({
      name: 'Rock Night Live',
      price: 1600,
    });
  });

  it('is empty when nothing changed', () => {
    expect(buildUpdatePayload(initial, initial)).toEqual({});
  });

  it('ignores letter case and spacing differences in the code and category', () => {
    expect(buildUpdatePayload({ ...initial, code: ' rock-1 ', category: 'Concert' }, initial)).toEqual({});
  });

  it('treats 1499.50 and 1499.5 as the same price', () => {
    expect(buildUpdatePayload({ ...initial, price: '1499.50' }, initial)).toEqual({});
  });

  it('converts a changed start time to an ISO timestamp', () => {
    const startsAt = toLocalInputValue(new Date(Date.now() + 20 * DAY).toISOString());

    expect(buildUpdatePayload({ ...initial, startsAt }, initial)).toEqual({ startsAt: fromLocalInputValue(startsAt) });
  });
});
