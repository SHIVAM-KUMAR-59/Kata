import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/Button.js';
import { TextField } from '../../components/ui/TextField.js';
import { cx } from '../../lib/cx.js';
import { capitalize } from '../../lib/format.js';
import { activeFilterCount, type EventFilters, type FilterErrors, type FilterField } from './events-filter.js';

const KNOWN_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

interface EventFiltersBarProps {
  filters: EventFilters;
  errors: FilterErrors;
  /** Called while typing. */
  onType: (field: FilterField, value: string) => void;
  /** Called for clicks and pickers. */
  onPick: (field: FilterField, value: string) => void;
  onClear: () => void;
}

export function EventFiltersBar({ filters, errors, onType, onPick, onClear }: EventFiltersBarProps) {
  const advancedCount = activeFilterCount({ ...filters, name: '' });
  const totalCount = activeFilterCount(filters);
  // Open from the start when the page was opened with advanced filters in the link.
  const [open, setOpen] = useState(() => advancedCount > 0);

  const current = filters.category.trim().toLowerCase();
  const categories = current && !KNOWN_CATEGORIES.includes(current) ? [...KNOWN_CATEGORIES, current] : KNOWN_CATEGORIES;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-60">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500"
            aria-hidden
          />
          <input
            type="search"
            aria-label="Search events"
            placeholder="Search events by name"
            value={filters.name}
            onChange={(event) => onType('name', event.target.value)}
            className="h-11 w-full rounded-xl border border-white/10 bg-white/5 pl-10 pr-10 text-sm text-slate-100 transition placeholder:text-neutral-500 hover:border-white/20 focus:border-white/50 focus:bg-white/[0.07] focus:outline-none focus:ring-4 focus:ring-white/10 [&::-webkit-search-cancel-button]:hidden"
          />
          {filters.name && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onPick('name', '')}
              className="absolute inset-y-0 right-1.5 my-auto grid h-8 w-8 place-items-center rounded-lg text-neutral-400 transition hover:bg-white/10 hover:text-white active:scale-90"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>

        <Button
          variant="secondary"
          aria-expanded={open}
          aria-controls="event-filters-panel"
          onClick={() => setOpen((value) => !value)}
          icon={<SlidersHorizontal className="h-4 w-4" aria-hidden />}
        >
          Filters
          {advancedCount > 0 && (
            <span className="rounded-full bg-white px-1.5 text-xs font-semibold text-ink-950">{advancedCount}</span>
          )}
        </Button>

        {totalCount > 0 && (
          <Button variant="ghost" onClick={onClear} icon={<X className="h-4 w-4" aria-hidden />}>
            Clear all
          </Button>
        )}
      </div>

      {open && (
        <div
          id="event-filters-panel"
          className="animate-fade-up space-y-5 rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl"
        >
          <TextField
            label="Venue"
            placeholder="Any venue"
            value={filters.venue}
            onChange={(event) => onType('venue', event.target.value)}
          />

          <div>
            <p className="mb-1.5 text-sm font-medium text-slate-300">Category</p>
            <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
              {categories.map((category) => {
                const pressed = current === category;
                return (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => onPick('category', pressed ? '' : category)}
                    className={cx(
                      'h-9 rounded-full border px-4 text-sm font-medium transition active:scale-95',
                      pressed
                        ? 'border-white bg-white text-ink-950 hover:bg-neutral-200'
                        : 'border-white/15 text-neutral-300 hover:border-white/30 hover:bg-white/10 hover:text-white',
                    )}
                  >
                    {capitalize(category)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="From"
              type="date"
              max={filters.to || undefined}
              value={filters.from}
              onChange={(event) => onPick('from', event.target.value)}
              error={errors.from}
            />
            <TextField
              label="To"
              type="date"
              min={filters.from || undefined}
              value={filters.to}
              onChange={(event) => onPick('to', event.target.value)}
              error={errors.to}
            />
            <TextField
              label="Min price"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="0"
              value={filters.minPrice}
              onChange={(event) => onType('minPrice', event.target.value)}
              error={errors.minPrice}
            />
            <TextField
              label="Max price"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="Any"
              value={filters.maxPrice}
              onChange={(event) => onType('maxPrice', event.target.value)}
              error={errors.maxPrice}
            />
          </div>
        </div>
      )}
    </div>
  );
}
