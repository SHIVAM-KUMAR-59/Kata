import { DialogNotice } from '../../components/feedback/DialogNotice.js';
import { ApiError } from '../../api/client.js';
import type { BookingSummary } from '../../api/types.js';
import { Button } from '../../components/ui/Button.js';
import { Modal } from '../../components/ui/Modal.js';
import { useToast } from '../../components/toast/ToastContext.js';
import { getErrorMessage } from '../../lib/errors.js';
import { formatEventDate, formatPrice } from '../../lib/format.js';
import { canCancelBooking } from './booking-status.js';
import { useCancelBooking } from './use-cancel-booking.js';

interface CancelBookingDialogProps {
  /** The booking, as of the latest refresh of the list (the page keeps this current). */
  booking: BookingSummary;
  /** True when the latest refresh no longer contains the booking. */
  removed: boolean;
  /** Current time in ms. */
  now: number;
  onClose: () => void;
}

function unavailableCopy(removed: boolean, booking: BookingSummary, now: number) {
  if (removed) {
    return { title: 'Booking not found', message: 'This booking no longer exists.' };
  }
  if (booking.status === 'CANCELLED') {
    return { title: 'Already cancelled', message: 'This booking was already cancelled, so there is nothing more to do.' };
  }
  if (new Date(booking.event.startsAt).getTime() <= now) {
    return { title: 'Event has started', message: 'Bookings cannot be cancelled once the event has begun.' };
  }
  return { title: 'Cannot cancel', message: 'This booking can no longer be cancelled.' };
}

export function CancelBookingDialog({ booking, removed, now, onClose }: CancelBookingDialogProps) {
  const toast = useToast();
  const cancel = useCancelBooking();
  const cancellable = !removed && canCancelBooking(booking, now);
  const busy = cancel.isPending;

  async function confirm() {
    if (busy || !cancellable) return;
    try {
      await cancel.mutateAsync(booking.id);
      toast.success(`Booking for ${booking.event.name} cancelled. Your seats were released.`);
      onClose();
    } catch (error) {
      // A rejected token is already announced (and the user signed out) by the auth provider.
      if (!(error instanceof ApiError && error.status === 401)) toast.error(getErrorMessage(error));
    }
  }

  if (!cancellable) {
    const { title, message } = unavailableCopy(removed, booking, now);
    return (
      <Modal title="Cancel booking" onClose={onClose}>
        <DialogNotice title={title} message={message} onClose={onClose} />
      </Modal>
    );
  }

  const { event, tickets } = booking;

  return (
    <Modal title="Cancel booking" onClose={onClose} dismissible={!busy}>
      <p className="text-sm text-neutral-400">
        Your seats go back on sale straight away. This cannot be undone.
      </p>

      <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
        <p className="font-semibold">{event.name}</p>
        <p className="mt-1 text-sm text-neutral-400">{event.venue}</p>
        <p className="text-sm text-neutral-400">
          <time dateTime={event.startsAt}>{formatEventDate(event.startsAt)}</time>
        </p>
        <p className="mt-3 text-sm font-medium">
          {`${tickets} ${tickets === 1 ? 'ticket' : 'tickets'} · ${formatPrice(booking.totalPrice)}`}
        </p>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button variant="secondary" disabled={busy} onClick={onClose} data-autofocus>
          Keep booking
        </Button>
        <Button variant="danger" loading={busy} onClick={() => void confirm()}>
          {busy ? 'Cancelling…' : 'Yes, cancel booking'}
        </Button>
      </div>
    </Modal>
  );
}
