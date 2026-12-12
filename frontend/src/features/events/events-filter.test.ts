import { describe, expect, it } from 'vitest';
import {
  activeFilterCount,
  buildEventsPath,
  EMPTY_FILTERS,
  filtersFromParams,
  filtersToParams,
  validateFilters,
} from './events-filter.js';

describe('filtersFromParams', () => {
  it('reads every supported filter', () => {
    const params = new URLSearchParams(
      'name=rock&venue=arena&category=concert&from=2027-03-01&to=2027-03-31&minPrice=100&maxPrice=900',
    );

    expect(filtersFromParams(params)).toEqual({
      name: 'rock',
      venue: 'arena',
      category: 'concert',
      from: '2027-03-01',
      to: '2027-03-31',
      minPrice: '100',
      maxPrice: '900',
    });
  });

  it('returns empty filters when there are no params', () => {
    expect(filtersFromParams(new URLSearchParams())).toEqual(EMPTY_FILTERS);
  });

  it('trims text values', () => {
    expect(filtersFromParams(new URLSearchParams({ name: '  rock  ' })).name).toBe('rock');
  });

  it('drops malformed dates and invalid prices', () => {
    const params = new URLSearchParams('from=next-friday&to=2027-13-45&minPrice=-5&maxPrice=abc');

    expect(filtersFromParams(params)).toEqual(EMPTY_FILTERS);
  });
});

describe('filtersToParams', () => {
  it('omits empty values and trims text', () => {
    const params = filtersToParams({ ...EMPTY_FILTERS, name: '  Rock Night ', minPrice: '100' });

    expect(params.toString()).toBe('name=Rock+Night&minPrice=100');
  });

  it('drops values the API would reject', () => {
    const params = filtersToParams({ ...EMPTY_FILTERS, from: 'tomorrow', maxPrice: '-3' });

    expect(params.toString()).toBe('');
  });
});

describe('buildEventsPath', () => {
  it('uses the plain list endpoint when no filter is set', () => {
    expect(buildEventsPath(EMPTY_FILTERS)).toBe('/events');
  });

  it('uses the search endpoint with only the filters that are set', () => {
    const path = buildEventsPath({ ...EMPTY_FILTERS, name: 'rock', category: 'concert', maxPrice: '500' });

    expect(path).toBe('/events/search?name=rock&category=concert&maxPrice=500');
  });
});

describe('activeFilterCount', () => {
  it('counts only filters that have a usable value', () => {
    expect(activeFilterCount(EMPTY_FILTERS)).toBe(0);
    expect(activeFilterCount({ ...EMPTY_FILTERS, name: '   ', venue: 'arena', minPrice: '10' })).toBe(2);
  });
});

describe('validateFilters', () => {
  it('accepts empty and sensible filters', () => {
    expect(validateFilters(EMPTY_FILTERS)).toEqual({});
    expect(validateFilters({ ...EMPTY_FILTERS, minPrice: '100', maxPrice: '500', from: '2027-03-01', to: '2027-03-31' })).toEqual({});
  });

  it('accepts equal bounds', () => {
    expect(validateFilters({ ...EMPTY_FILTERS, minPrice: '300', maxPrice: '300', from: '2027-03-01', to: '2027-03-01' })).toEqual({});
  });

  it('flags a min price above the max price', () => {
    expect(validateFilters({ ...EMPTY_FILTERS, minPrice: '500', maxPrice: '100' }).minPrice).toBe(
      'Must not exceed the max price',
    );
  });

  it('flags a start date after the end date', () => {
    expect(validateFilters({ ...EMPTY_FILTERS, from: '2027-03-31', to: '2027-03-01' }).from).toBe(
      'Must be on or before the end date',
    );
  });

  it('flags negative prices', () => {
    expect(validateFilters({ ...EMPTY_FILTERS, minPrice: '-1' }).minPrice).toBe('Must be 0 or more');
  });
});
