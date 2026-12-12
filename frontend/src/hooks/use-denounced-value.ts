import { useEffect, useState } from 'react';

/**
 * Follows `value` after it has stopped changing for `delayMs`.
 * The setter lets callers skip the wait (for clicks that should apply at once).
 */
export function useDebouncedValue<T>(value: T, delayMs = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    if (Object.is(value, debounced)) return;
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, debounced, delayMs]);

  return [debounced, setDebounced] as const;
}
