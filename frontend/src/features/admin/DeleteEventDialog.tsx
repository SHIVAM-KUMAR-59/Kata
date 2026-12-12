import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ApiError } from '../../api/client.js';
import type { EventItem } from '../../api/types.js';
import { DialogNotice } from '../../components/feedback/DialogNotice.js';
import { useToast } from '../../components/toast/ToastContext.js';
import { Button } from '../../components/ui/Button.js';
import { Modal } from '../../components/ui/Modal.js';
import { getErrorMessage } from '../../lib/errors.js';
import { formatEventDate } from '../../lib/format.js';
import { useDeleteEvent } from './use-event-mutations.js';

interface DeleteEventDialogProps {
  event: EventItem;
  /** True when the latest refresh no longer contains the event. */
  removed: boolean;
  onClose: () => void;
}

export function DeleteEventDialog({ event, removed, onClose }: DeleteEventDialogProps) {
  const toast = useToast();
  const remove = useDeleteEvent();
  // The API refuses to delete an event that has bookings. That is permanent, not stale data.
  const [hasBookings, setHasBookings] = useState(false);
  const busy = remove.isPending;

  async function confirm() {
    if (busy) return;
    try {
      await remove.mutateAsync(event.id);
      toast.success(`Deleted ${event.name}.`);
      onClose();
    } catch (error) {
      // A rejected token is already announced (and the user signed out) by the auth provider.
      if (error instanceof ApiError && error.status === 401) return;
      if (error instanceof ApiError && error.status === 409) setHasBookings(true);
      toast.error(getErrorMessage(error));
    }
  }

  if (removed || hasBookings) {
    return (
      <Modal title="Delete event" onClose={onClose}>
        <DialogNotice
          title={removed ? 'Event not found' : 'Event has bookings'}
          message={
            removed
              ? 'This event was already deleted or has started, so it is no longer in the list.'
              : 'Events that people have booked cannot be deleted, and cancelled bookings still count. You can edit the event instead.'
          }
          onClose={onClose}
        />
      </Modal>
    );
  }

  return (
    <Modal
      title="Delete event"
      description="This permanently removes the event. This cannot be undone."
      onClose={onClose}
      dismissible={!busy}
    >
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
        <p className="font-semibold">{event.name}</p>
        <p className="mt-1 text-sm text-neutral-400">{`${event.code} · ${event.venue}`}</p>
        <p className="text-sm text-neutral-400">
          <time dateTime={event.startsAt}>{formatEventDate(event.startsAt)}</time>
        </p>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button variant="secondary" disabled={busy} onClick={onClose} data-autofocus>
          Keep event
        </Button>
        <Button
          variant="danger"
          loading={busy}
          onClick={() => void confirm()}
          icon={<Trash2 className="h-4 w-4" aria-hidden />}
        >
          {busy ? 'Deleting…' : 'Delete event'}
        </Button>
      </div>
    </Modal>
  );
}
