import { Plus } from 'lucide-react';
import type { FormEvent } from 'react';
import { ApiError } from '../../api/client.js';
import type { EventItem } from '../../api/types.js';
import { DialogNotice } from '../../components/feedback/DialogNotice.js';
import { useToast } from '../../components/toast/ToastContext.js';
import { Button } from '../../components/ui/Button.js';
import { Modal } from '../../components/ui/Modal.js';
import { TextField } from '../../components/ui/TextField.js';
import { getErrorMessage } from '../../lib/errors.js';
import { useForm } from '../../lib/use-form.js';
import { MAX_SEATS_PER_ADDITION, validateSeatsToAdd } from './seats-rules.js';
import { useAddSeats } from './use-event-mutations.js';

const PRESETS = [10, 50, 100];

interface AddSeatsDialogProps {
  event: EventItem;
  /** True when the latest refresh no longer contains the event. */
  removed: boolean;
  onClose: () => void;
}

export function AddSeatsDialog({ event, removed, onClose }: AddSeatsDialogProps) {
  const toast = useToast();
  const addSeats = useAddSeats();
  const form = useForm<'seats'>({ seats: '' }, (values) => {
    const message = validateSeatsToAdd(values.seats);
    return message ? { seats: message } : {};
  });
  const busy = addSeats.isPending;
  const toAdd = validateSeatsToAdd(form.values.seats) ? 0 : Number(form.values.seats.trim());

  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (busy || !form.submit()) return;

    const seats = Number(form.values.seats.trim());
    try {
      await addSeats.mutateAsync({ id: event.id, seats });
      toast.success(`Added ${seats} ${seats === 1 ? 'seat' : 'seats'} to ${event.name}.`);
      onClose();
    } catch (error) {
      // A rejected token is already announced (and the user signed out) by the auth provider.
      if (error instanceof ApiError && error.status === 401) return;
      toast.error(getErrorMessage(error));
    }
  }

  if (removed) {
    return (
      <Modal title="Add seats" onClose={onClose}>
        <DialogNotice
          title="Event not found"
          message="This event was deleted or has already started, so it is no longer in the list."
          onClose={onClose}
        />
      </Modal>
    );
  }

  return (
    <Modal title="Add seats" description={`Increase capacity for ${event.name}.`} onClose={onClose} dismissible={!busy}>
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <TextField
          label="Seats to add"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_SEATS_PER_ADDITION}
          step={1}
          placeholder="50"
          data-autofocus
          value={form.values.seats}
          onChange={(changeEvent) => form.setValue('seats', changeEvent.target.value)}
          onBlur={() => form.touch('seats')}
          error={form.errorFor('seats')}
          disabled={busy}
        />

        <div className="flex flex-wrap gap-2">
          {PRESETS.map((amount) => (
            <button
              key={amount}
              type="button"
              disabled={busy}
              onClick={() => form.setValue('seats', String(amount))}
              className="h-9 rounded-full border border-white/15 px-4 text-sm font-medium text-neutral-300 transition hover:border-white/30 hover:bg-white/10 hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent disabled:active:scale-100"
            >
              {`+${amount}`}
            </button>
          ))}
        </div>

        <dl className="space-y-2 border-t border-white/10 pt-4 text-sm">
          <div className="flex items-center justify-between">
            <dt className="text-neutral-400">Currently</dt>
            <dd>{event.seatsAvailable}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="font-medium">After adding</dt>
            <dd aria-live="polite" className="text-2xl font-semibold tracking-tight">
              {event.seatsAvailable + toAdd}
            </dd>
          </div>
        </dl>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} icon={<Plus className="h-4 w-4" aria-hidden />}>
            {busy ? 'Adding…' : 'Add seats'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
