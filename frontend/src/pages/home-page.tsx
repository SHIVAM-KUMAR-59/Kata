import { CalendarX, RefreshCw } from 'lucide-react';
import { useEffect } from 'react';
import { EmptyState } from '../components/feedback/EmptyState.js';
import { ErrorScreen } from '../components/feedback/ErrorScreen.js';
import { useToast } from '../components/toast/ToastContext.js';
import { Button } from '../components/ui/Button.js';
import { useAuth } from '../features/auth/auth-context.js';
import { EventCard } from '../features/events/EventCard.js';
import { EventsSkeleton } from '../features/events/EventsSkeleton.js';
import { useEvents } from '../features/events/use-events.js';
import { useNow } from '../hooks/use-now.js';
import { getErrorMessage } from '../lib/errors.js';
import { firstName } from '../lib/format.js';

export function HomePage() {
  const { user } = useAuth();
  const toast = useToast();
  const now = useNow();
  const events = useEvents();
  const { data, error, isError, isFetching, isRefetchError, errorUpdatedAt, refetch } = events;

  // A failed refresh must not hide the events already on screen, so it is reported as a toast.
  useEffect(() => {
    if (isRefetchError) toast.error(`Could not refresh events. ${getErrorMessage(error)}`);
  }, [isRefetchError, errorUpdatedAt, error, toast]);

  if (!user) return null;

  let content;
  if (data) {
    content =
      data.length === 0 ? (
        <EmptyState
          icon={<CalendarX className="h-6 w-6" aria-hidden />}
          title="No upcoming events"
          message="There is nothing on the calendar right now. Check back soon."
        />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((event, index) => (
            <li key={event.id} className="flex">
              <div className="w-full">
                <EventCard
                  event={event}
                  now={now}
                  index={index}
                  // Placeholder until the booking dialog is built in the next step.
                  onBook={(selected) => toast.info(`Booking for ${selected.name} opens in the next update.`)}
                />
              </div>
            </li>
          ))}
        </ul>
      );
  } else if (isError) {
    content = (
      <ErrorScreen
        title="Could not load events"
        message={getErrorMessage(error)}
        onRetry={() => void refetch()}
        retrying={isFetching}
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

      <div className="mt-10 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Upcoming events</h2>
          {data && data.length > 0 && (
            <p className="text-sm text-neutral-500">{`${data.length} ${data.length === 1 ? 'event' : 'events'}`}</p>
          )}
        </div>
        {data && (
          <Button
            variant="secondary"
            size="sm"
            loading={isFetching}
            onClick={() => void refetch()}
            icon={<RefreshCw className="h-4 w-4" aria-hidden />}
          >
            Refresh
          </Button>
        )}
      </div>

      <div className="mt-5">{content}</div>
    </section>
  );
}
