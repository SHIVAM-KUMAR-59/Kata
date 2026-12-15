import { useState } from 'react';
import { ApiError } from '../../api/client.js';
import type { TicketHoldRecord } from '../../api/types.js';
import { useToast } from '../../components/toast/ToastContext.js';
import { Button } from '../../components/ui/Button.js';
import { formatPrice } from '../../lib/format.js';
import { getErrorMessage } from '../../lib/errors.js';
import { useBookHeldTickets, useReleaseTicketHold, useTicketHolds } from './use-ticket-holds.js';

function TicketHoldCard({ hold }: { hold: TicketHoldRecord }) {
  const toast = useToast();
  const book = useBookHeldTickets();
  const release = useReleaseTicketHold();
  const [busy, setBusy] = useState(false);
  const label = `${hold.tickets} ${hold.tickets === 1 ? 'ticket' : 'tickets'}`;

  async function bookHeldTickets() {
    if (busy) return;
    setBusy(true);
    try {
      const { booking } = await book.mutateAsync(hold.id);
      toast.success(`Booked ${label} for ${hold.event?.name ?? 'your event'}. Total ${formatPrice(booking.totalPrice)}.`);
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function releaseHold() {
    if (busy) return;
    setBusy(true);
    try {
      await release.mutateAsync(hold.id);
      toast.success('Your held seats are available again.');
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article aria-label={`Held tickets for ${hold.event?.name ?? 'event'}`} className="rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{hold.event?.name ?? 'Event'}</h3>
          {hold.event && <p className="mt-1 text-sm text-neutral-400">{hold.event.venue}</p>}
        </div>
        <p className="text-sm text-amber-100">{label} on hold</p>
      </div>
      <p className="mt-2 text-xs text-neutral-400">
        Expires {new Date(hold.expiresAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={busy} loading={book.isPending} onClick={() => void bookHeldTickets()}>
          Book held tickets
        </Button>
        <Button variant="secondary" disabled={busy} loading={release.isPending} onClick={() => void releaseHold()}>
          Release hold
        </Button>
      </div>
    </article>
  );
}

export function TicketHoldsPanel() {
  const { data: holds } = useTicketHolds();
  if (!holds?.length) return null;

  return (
    <section aria-labelledby="ticket-holds-heading" className="mb-8 rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
      <div className="mb-4">
        <h2 id="ticket-holds-heading" className="text-lg font-semibold">Seats you’re holding</h2>
        <p className="mt-1 text-sm text-neutral-400">Book them before they expire, or release them for other fans.</p>
      </div>
      <div className="space-y-3">
        {holds.map((hold) => <TicketHoldCard key={hold.id} hold={hold} />)}
      </div>
    </section>
  );
}
