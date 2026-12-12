import { CalendarX, Plus, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { EventItem } from '../api/types.js';
import { EmptyState } from '../components/feedback/EmptyState.js';
import { ErrorScreen } from '../components/feedback/ErrorScreen.js';
import { useToast } from '../components/toast/ToastContext.js';
import { Button } from '../components/ui/Button.js';
import { AddSeatsDialog } from '../features/admin/AddSeatsDialog.js';
import { AdminEventRow } from '../features/admin/AdminEventRow.js';
import { AdminEventsSkeleton } from '../features/admin/AdminEventsSkeleton.js';
import { DeleteEventDialog } from '../features/admin/DeleteEventDialog.js';
import { EventFormDialog } from '../features/admin/EventFormDialog.js';
import { EMPTY_FILTERS } from '../features/events/events-filter.js';
import { useEvents } from '../features/events/use-events.js';
import { useNow } from '../hooks/use-now.js';
import { getErrorMessage } from '../lib/errors.js';
import { useDocumentTitle } from '../hooks/use-document-title.js';

type DialogState = { kind: 'create' } | { kind: 'edit' | 'delete' | 'seats'; event: EventItem };

export function AdminEventsPage() {
  useDocumentTitle('Manage events');
  const toast = useToast();
  const now = useNow();
  // The same query as the dashboard, so both pages share one cache.
  const { data, error, isError, isFetching, isRefetchError, errorUpdatedAt, refetch } = useEvents(EMPTY_FILTERS);
  const [dialog, setDialog] = useState<DialogState | null>(null);

  // The event a dialog is about, as of the latest refresh. Missing means it was deleted or has started.
  const target = dialog && dialog.kind !== 'create' ? dialog.event : null;
  const liveEvent = target ? data?.find((event) => event.id === target.id) : undefined;
  const removed = target !== null && data !== undefined && liveEvent === undefined;
  const close = () => setDialog(null);

  // A failed refresh must not hide the events already on screen, so it is reported as a toast.
  useEffect(() => {
    if (isRefetchError) toast.error(`Could not refresh events. ${getErrorMessage(error)}`);
  }, [isRefetchError, errorUpdatedAt, error, toast]);

  let content;
  if (data) {
    content =
      data.length === 0 ? (
        <EmptyState
          icon={<CalendarX className="h-6 w-6" aria-hidden />}
          title="No events yet"
          message="Create the first event with the New event button."
        />
      ) : (
        <ul className="space-y-4">
          {data.map((event, index) => (
            <li key={event.id}>
              <AdminEventRow
                event={event}
                now={now}
                index={index}
                onEdit={(selected) => setDialog({ kind: 'edit', event: selected })}
                onAddSeats={(selected) => setDialog({ kind: 'seats', event: selected })}
                onDelete={(selected) => setDialog({ kind: 'delete', event: selected })}
              />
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
    content = <AdminEventsSkeleton />;
  }

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="flex animate-fade-up flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-neutral-400">Admin</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Manage events</h1>
          {data && data.length > 0 && (
            <p className="mt-2 text-sm text-neutral-500">{`${data.length} ${data.length === 1 ? 'event' : 'events'}`}</p>
          )}
        </div>
        <div className="flex gap-2">
          {data && (
            <Button
              variant="secondary"
              loading={isFetching}
              onClick={() => void refetch()}
              icon={<RefreshCw className="h-4 w-4" aria-hidden />}
            >
              Refresh
            </Button>
          )}
          <Button onClick={() => setDialog({ kind: 'create' })} icon={<Plus className="h-4 w-4" aria-hidden />}>
            New event
          </Button>
        </div>
      </header>

      <div className="mt-8">{content}</div>

      {dialog?.kind === 'create' && <EventFormDialog onClose={close} />}
      {dialog?.kind === 'edit' && (
        <EventFormDialog key={dialog.event.id} event={liveEvent ?? dialog.event} removed={removed} onClose={close} />
      )}
      {dialog?.kind === 'delete' && (
        <DeleteEventDialog key={dialog.event.id} event={liveEvent ?? dialog.event} removed={removed} onClose={close} />
      )}
      {dialog?.kind === 'seats' && (
        <AddSeatsDialog key={dialog.event.id} event={liveEvent ?? dialog.event} removed={removed} onClose={close} />
      )}
    </section>
  );
}
