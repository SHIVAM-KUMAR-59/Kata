import { Prisma } from '../../generated/prisma/client.js';
import type { Booking } from '../../generated/prisma/client.js';
import { HttpError } from '../../lib/http-error.js';
import { prisma } from '../../lib/prisma.js';

/** Public shape of a booking. Converts the Decimal total to a plain number. */
export function toBookingDto(booking: Booking) {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    totalPrice: Number(booking.totalPrice),
    status: booking.status,
    bookedAt: booking.bookedAt,
    cancelledAt: booking.cancelledAt,
  };
}
export type BookingDto = ReturnType<typeof toBookingDto>;

/**
 * Books `tickets` seats for `userId`.
 *
 * The seat decrement is one conditional UPDATE (enough seats AND event not started),
 * so concurrent requests cannot oversell. The booking insert runs in the same
 * transaction, so a failure rolls the decrement back.
 */
export async function bookTickets(userId: string, eventId: string, tickets: number): Promise<BookingDto> {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const claimed = await tx.event.updateMany({
      where: { id: eventId, startsAt: { gt: now }, seatsAvailable: { gte: tickets } },
      data: { seatsAvailable: { decrement: tickets } },
    });

    if (claimed.count === 0) {
      // The conditional update failed. Work out why so the client gets a clear error.
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) throw new HttpError(404, 'Event not found');
      if (event.startsAt <= now) throw new HttpError(400, 'This event has already started');
      throw new HttpError(409, `Only ${event.seatsAvailable} seat(s) available`);
    }

    // Safe to read now: our own decrement holds the row lock until commit.
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    const booking = await tx.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        // Decimal arithmetic avoids float drift. The price is snapshotted here.
        totalPrice: new Prisma.Decimal(event.price).mul(tickets),
      },
    });
    return toBookingDto(booking);
  });
}
