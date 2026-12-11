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

/** The caller's bookings, newest first, each with a short event summary and a `canCancel` flag. */
export async function listMyBookings(userId: string) {
  const now = new Date();
  const bookings = await prisma.booking.findMany({
    where: { userId },
    include: { event: true },
    orderBy: { bookedAt: 'desc' },
  });

  return bookings.map((booking) => ({
    ...toBookingDto(booking),
    event: {
      id: booking.event.id,
      code: booking.event.code,
      name: booking.event.name,
      venue: booking.event.venue,
      category: booking.event.category,
      startsAt: booking.event.startsAt,
    },
    canCancel: booking.status === 'CONFIRMED' && booking.event.startsAt > now,
  }));
}

/**
 * Cancels the caller's own booking and returns its tickets to the event.
 * The status flip is a conditional UPDATE inside the transaction, so concurrent
 * cancels cannot both succeed and the seats are returned exactly once.
 */
export async function cancelBooking(userId: string, bookingId: string): Promise<BookingDto> {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const booking = await tx.booking.findUnique({ where: { id: bookingId }, include: { event: true } });

    if (!booking) throw new HttpError(404, 'Booking not found');
    if (booking.userId !== userId) throw new HttpError(403, 'You can only cancel your own bookings');
    if (booking.status === 'CANCELLED') throw new HttpError(409, 'Booking is already cancelled');
    if (booking.event.startsAt <= now) {
      throw new HttpError(400, 'Cannot cancel a booking after the event has started');
    }

    const claimed = await tx.booking.updateMany({
      where: { id: bookingId, status: 'CONFIRMED' },
      data: { status: 'CANCELLED', cancelledAt: now },
    });
    // Another request cancelled it between our read and this update.
    if (claimed.count === 0) throw new HttpError(409, 'Booking is already cancelled');

    await tx.event.update({
      where: { id: booking.eventId },
      data: { seatsAvailable: { increment: booking.tickets } },
    });

    return toBookingDto(await tx.booking.findUniqueOrThrow({ where: { id: bookingId } }));
  });
}
