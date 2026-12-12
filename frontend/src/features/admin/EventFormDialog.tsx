import { Plus, Save } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { ApiError } from '../../api/client.js';
import type { EventItem } from '../../api/types.js';
import { DialogNotice } from '../../components/feedback/DialogNotice.js';
import { useToast } from '../../components/toast/ToastContext.js';
import { Button } from '../../components/ui/Button.js';
import { Modal } from '../../components/ui/Modal.js';
import { TextField } from '../../components/ui/TextField.js';
import { getErrorMessage } from '../../lib/errors.js';
import { useForm } from '../../lib/use-form.js';
import { EVENT_CATEGORIES } from '../events/categories.js';
import {
  buildCreatePayload,
  buildUpdatePayload,
  EMPTY_EVENT_FORM,
  eventToFormValues,
  normalizeEventCode,
  validateEventForm,
  type EventFormField,
} from './event-form.js';
import { useCreateEvent, useUpdateEvent } from './use-event-mutations.js';

interface EventFormDialogProps {
  /** The event to edit. Leave out to create a new one. */
  event?: EventItem | undefined;
  /** True when the latest refresh no longer contains the event being edited. */
  removed?: boolean;
  onClose: () => void;
}

export function EventFormDialog({ event, removed = false, onClose }: EventFormDialogProps) {
  const editing = event !== undefined;
  const toast = useToast();
  const create = useCreateEvent();
  const update = useUpdateEvent();
  // What the form started with. Changes are measured against this, not against later refreshes.
  const [initial] = useState(() => (event ? eventToFormValues(event) : EMPTY_EVENT_FORM));
  const form = useForm<EventFormField>(initial, (values) => validateEventForm(values, editing ? { initial } : {}));
  // The code the server rejected as a duplicate, so the message goes away as soon as the code changes.
  const [rejectedCode, setRejectedCode] = useState<string | null>(null);
  const busy = create.isPending || update.isPending;

  const pristine = editing && Object.keys(buildUpdatePayload(form.values, initial)).length === 0;
  const codeError =
    form.errorFor('code') ??
    (rejectedCode !== null && rejectedCode === normalizeEventCode(form.values.code)
      ? 'This code is already in use'
      : undefined);

  const bind = (field: EventFormField) => ({
    value: form.values[field],
    onChange: (changeEvent: ChangeEvent<HTMLInputElement>) => form.setValue(field, changeEvent.target.value),
    onBlur: () => form.touch(field),
    error: form.errorFor(field),
    disabled: busy,
  });

  async function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (busy || pristine || !form.submit()) return;

    try {
      if (event) {
        await update.mutateAsync({ id: event.id, changes: buildUpdatePayload(form.values, initial) });
        toast.success(`Saved changes to ${form.values.name.trim()}.`);
      } else {
        const payload = buildCreatePayload(form.values);
        await create.mutateAsync(payload);
        toast.success(`Created ${payload.name}.`);
      }
      onClose();
    } catch (error) {
      // A rejected token is already announced (and the user signed out) by the auth provider.
      if (error instanceof ApiError && error.status === 401) return;
      if (error instanceof ApiError && error.status === 409) setRejectedCode(normalizeEventCode(form.values.code));
      toast.error(getErrorMessage(error));
    }
  }

  if (removed) {
    return (
      <Modal title="Edit event" onClose={onClose}>
        <DialogNotice
          title="Event not found"
          message="This event was deleted or has already started, so it is no longer in the list."
          onClose={onClose}
        />
      </Modal>
    );
  }

  return (
    <Modal title={editing ? 'Edit event' : 'New event'} size="lg" onClose={onClose} dismissible={!busy}>
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Event code"
            placeholder="ROCK-2027"
            autoComplete="off"
            hint="Unique. Letters, digits and hyphens"
            data-autofocus
            {...bind('code')}
            error={codeError}
          />
          <div>
            <TextField label="Category" placeholder="concert" list="event-categories" autoComplete="off" {...bind('category')} />
            <datalist id="event-categories">
              {EVENT_CATEGORIES.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
          </div>
        </div>

        <TextField label="Name" placeholder="Rock Night" autoComplete="off" {...bind('name')} />
        <TextField label="Venue" placeholder="City Arena" autoComplete="off" {...bind('venue')} />

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Date and time" type="datetime-local" hint="In your local time zone" {...bind('startsAt')} />
          <TextField
            label="Price (₹)"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            placeholder="0"
            {...bind('price')}
          />
        </div>

        {editing ? (
          <p className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-neutral-400">
            Seats are changed with the Add seats action, so they cannot be edited here.
          </p>
        ) : (
          <TextField label="Seats" type="number" inputMode="numeric" min={0} step={1} placeholder="100" {...bind('seatsAvailable')} />
        )}

        <div className="grid grid-cols-2 gap-3 pt-2">
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            loading={busy}
            disabled={pristine}
            icon={editing ? <Save className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
          >
            {busy ? (editing ? 'Saving…' : 'Creating…') : editing ? 'Save changes' : 'Create event'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
