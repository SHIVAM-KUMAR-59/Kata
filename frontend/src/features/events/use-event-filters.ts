import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDebouncedValue } from '../../hooks/use-denounced-value.js';
import {
  activeFilterCount,
  EMPTY_FILTERS,
  filtersFromParams,
  filtersToParams,
  validateFilters,
  type EventFilters,
  type FilterField,
} from './events-filter.js';

/**
 * Filter state for the dashboard.
 *
 * - `draft` is what the inputs show and updates on every keystroke.
 * - `applied` follows `draft` after a short pause. It drives the request and the URL.
 * - The URL only mirrors `applied`, and is read once, when the page opens.
 */
export function useEventFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [draft, setDraft] = useState<EventFilters>(() => filtersFromParams(searchParams));
  const [applied, setApplied] = useDebouncedValue(draft);

  const appliedQuery = filtersToParams(applied).toString();
  useEffect(() => {
    if (appliedQuery !== searchParams.toString()) {
      setSearchParams(new URLSearchParams(appliedQuery), { replace: true });
    }
  }, [appliedQuery, searchParams, setSearchParams]);

  /** For typing: applied after a short pause. */
  const setField = useCallback((field: FilterField, value: string) => {
    setDraft((current: EventFilters) => ({ ...current, [field]: value }));
  }, []);

  /** For clicks and pickers: applied immediately. */
  const setFieldNow = useCallback(
    (field: FilterField, value: string) => {
      const next = { ...draft, [field]: value };
      setDraft(next);
      setApplied(next);
    },
    [draft, setApplied],
  );

  const clear = useCallback(() => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
  }, [setApplied]);

  return {
    draft,
    applied,
    errors: validateFilters(draft),
    activeCount: activeFilterCount(draft),
    hasAppliedFilters: activeFilterCount(applied) > 0,
    /** False while the applied filters are contradictory (so no request is made). */
    canSearch: Object.keys(validateFilters(applied)).length === 0,
    setField,
    setFieldNow,
    clear,
  };
}
