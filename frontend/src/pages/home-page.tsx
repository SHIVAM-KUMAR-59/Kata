import { CalendarX, RefreshCw, SearchX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState } from '../components/feedback/EmptyState.js';
import { ErrorScreen } from '../components/feedback/ErrorScreen.js';
import { useToast } from '../components/toast/ToastContext.js';
import { Button } from '../components/ui/Button.js';
import { useAuth } from '../features/auth/auth-context.js';
import { EventCard } from '../features/events/EventCard.js';
import { EventFiltersBar } from '../features/events/EventFiltersBar.js';
import { EventsSkeleton } from '../features/events/EventsSkeleton.js';
import { useEventFilters } from '../features/events/use-event-filters.js';
import { useEvents } from '../features/events/use-events.js';
import { useNow } from '../hooks/use-now.js';
import { cx } from '../lib/cx.js';
import { getErrorMessage } from '../lib/errors.js';
import { firstName } from '../lib/format.js';
import type { EventItem } from '../api/types.js';
import { BookDialog } from '../features/bookings/BookDialog.js';
import { useDocumentTitle } from '../hooks/use-document-title.js';

export function HomePage() {
  const { user } = useAuth();
  const toast = useToast();
  const now = useNow();
  const filters = useEventFilters();
  const events = useEvents(filters.applied, filters.canSearch);
  const { data, error, isError, isFetching, isPlaceholderData, isRefetchError, errorUpdatedAt, refetch } = events;

  const [selected, setSelected] = useState<EventItem | null>(null);
  // The event being booked as of the latest refresh. Missing means it started, was deleted or no longer matches.
  const liveSelected = selected ? data?.find((event) => event.id === selected.id) : undefined;

  // True while a new search loads and the previous results are still on screen.
  const searching = isFetching && isPlaceholderData;

  // A failed refresh must not hide the events already on screen, so it is reported as a toast.
  useEffect(() => {
    if (isRefetchError) toast.error(`Could not refresh events. ${getErrorMessage(error)}`);
  }, [isRefetchError, errorUpdatedAt, error, toast]);

  useDocumentTitle('Events');
  if (!user) return null;

  let content;
  if (data) {
    if (data.length === 0) {
      content = filters.hasAppliedFilters ? (
        <EmptyState
          icon={<SearchX className="h-6 w-6" aria-hidden />}
          title="No matching events"
          message="Nothing fits those filters. Try a different search or loosen them."
          action={
            <Button variant="secondary" onClick={filters.clear}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <EmptyState
          icon={<CalendarX className="h-6 w-6" aria-hidden />}
          title="No upcoming events"
          message="There is nothing on the calendar right now. Check back soon."
        />
      );
    } else {
      content = (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((event, index) => (
            <li key={event.id} className="flex">
              <div className="w-full">
                <EventCard
                  event={event}
                  now={now}
                  index={index}
                  // Placeholder until the booking dialog is built in the next step.
                  onBook={setSelected}
                />
              </div>
            </li>
          ))}
        </ul>
      );
    }
  } else if (isError) {
    content = (
      <ErrorScreen
        title="Could not load events"
        message={getErrorMessage(error)}
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    );
  } else if (!filters.canSearch) {
    content = (
      <EmptyState
        icon={<SearchX className="h-6 w-6" aria-hidden />}
        title="Check your filters"
        message="Fix the highlighted fields to see matching events."
      />
    );
  } else {
    content = <EventsSkeleton />;
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="animate-fade-up">
        <p className="text-sm font-medium text-neutral-400">Dashboard</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{`Welcome, ${firstName(user.name)}`}</h1>
        <p className="mt-2 max-w-xl text-neutral-400">Pick an event and grab your seats before they are gone.</p>
      </header>

      <div className="mt-8">
        <EventFiltersBar
          filters={filters.draft}
          errors={filters.errors}
          onType={filters.setField}
          onPick={filters.setFieldNow}
          onClear={filters.clear}
        />
      </div>

      <div className="mt-8 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Upcoming events</h2>
          {data && data.length > 0 && (
            <p className="text-sm text-neutral-500">
              {`${data.length} ${data.length === 1 ? 'event' : 'events'}${filters.hasAppliedFilters ? ' found' : ''}`}
            </p>
          )}
        </div>
        {data && (
          <Button
            variant="secondary"
            size="sm"
            loading={isFetching}
            disabled={!filters.canSearch}
            onClick={() => void refetch()}
            icon={<RefreshCw className="h-4 w-4" aria-hidden />}
          >
            Refresh
          </Button>
        )}
      </div>

      <div
        aria-busy={searching || undefined}
        className={cx('mt-5 transition-opacity duration-200', searching && 'opacity-60')}
      >
        {content}
      </div>

      {selected && (
        <BookDialog
          key={selected.id}
          event={liveSelected ?? selected}
          removed={data !== undefined && liveSelected === undefined}
          now={now}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  );
}
