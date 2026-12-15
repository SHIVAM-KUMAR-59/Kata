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

export const TICKET_HOLD_MINUTES = 10;
export const MAX_TICKETS_PER_EVENT = 5;

async function lockEvent(tx: Prisma.TransactionClient, eventId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
  const event = await tx.event.findUnique({ where: { id: eventId } });
  if (!event) throw new HttpError(404, 'Event not found');
  return event;
}

/** Must run while the event row is locked. Expired seats become available exactly once. */
async function expireHolds(tx: Prisma.TransactionClient, eventId: string, now: Date) {
  const expired = await tx.ticketHold.findMany({ where: { eventId, expiresAt: { lte: now } } });
  if (!expired.length) return;
  const deleted = await tx.ticketHold.deleteMany({ where: { id: { in: expired.map(({ id }) => id) } } });
  if (deleted.count) {
    await tx.event.update({
      where: { id: eventId },
      data: { seatsAvailable: { increment: expired.reduce((sum, item) => sum + item.tickets, 0) } },
    });
  }
}

async function ticketsInUse(tx: Prisma.TransactionClient, userId: string, eventId: string, now: Date) {
  const [booked, held] = await Promise.all([
    tx.booking.aggregate({ where: { userId, eventId, status: 'CONFIRMED' }, _sum: { tickets: true } }),
    tx.ticketHold.aggregate({ where: { userId, eventId, expiresAt: { gt: now } }, _sum: { tickets: true } }),
  ]);
  return (booked._sum.tickets ?? 0) + (held._sum.tickets ?? 0);
}

export async function holdTickets(userId: string, eventId: string, tickets: number) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const event = await lockEvent(tx, eventId);
    await expireHolds(tx, eventId, now);
    if (event.startsAt <= now) throw new HttpError(400, 'This event has already started');
    if ((await ticketsInUse(tx, userId, eventId, now)) + tickets > MAX_TICKETS_PER_EVENT) {
      throw new HttpError(409, 'You can book no more than 5 tickets for this event');
    }
    const updated = await tx.event.updateMany({ where: { id: eventId, seatsAvailable: { gte: tickets } }, data: { seatsAvailable: { decrement: tickets } } });
    if (!updated.count) {
      const current = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
      throw new HttpError(409, `Only ${current.seatsAvailable} seat(s) available`);
    }
    return tx.ticketHold.create({
      data: { userId, eventId, tickets, expiresAt: new Date(now.getTime() + TICKET_HOLD_MINUTES * 60_000) },
    });
  });
}

export async function releaseTicketHold(userId: string, holdId: string) {
  return prisma.$transaction(async (tx) => {
    const hold = await tx.ticketHold.findUnique({ where: { id: holdId } });
    if (!hold) throw new HttpError(404, 'Ticket hold not found');
    if (hold.userId !== userId) throw new HttpError(403, 'You can only release your own holds');
    const now = new Date();
    await lockEvent(tx, hold.eventId);
    const deleted = await tx.ticketHold.deleteMany({ where: { id: holdId } });
    if (deleted.count) await tx.event.update({ where: { id: hold.eventId }, data: { seatsAvailable: { increment: hold.tickets } } });
    return { ...hold, releasedAt: now };
  });
}

export async function bookHeldTickets(userId: string, holdId: string): Promise<BookingDto> {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const hold = await tx.ticketHold.findUnique({ where: { id: holdId } });
    if (!hold) throw new HttpError(404, 'Ticket hold not found or expired');
    if (hold.userId !== userId) throw new HttpError(403, 'You can only book your own holds');
    const event = await lockEvent(tx, hold.eventId);
    await expireHolds(tx, hold.eventId, now);
    if (hold.expiresAt <= now) throw new HttpError(409, 'Ticket hold has expired');
    if (event.startsAt <= now) throw new HttpError(400, 'This event has already started');
    await tx.ticketHold.delete({ where: { id: holdId } });
    const booking = await tx.booking.create({
      data: { userId, eventId: hold.eventId, tickets: hold.tickets, totalPrice: new Prisma.Decimal(event.price).mul(hold.tickets) },
    });
    return toBookingDto(booking);
  });
}

export async function listMyTicketHolds(userId: string) {
  const holds = await prisma.ticketHold.findMany({
    where: { userId, expiresAt: { gt: new Date() } },
    include: { event: true },
    orderBy: { expiresAt: 'asc' },
  });
  return holds.map((hold) => ({
    id: hold.id,
    userId: hold.userId,
    eventId: hold.eventId,
    tickets: hold.tickets,
    expiresAt: hold.expiresAt,
    createdAt: hold.createdAt,
    event: {
      id: hold.event.id,
      code: hold.event.code,
      name: hold.event.name,
      venue: hold.event.venue,
      category: hold.event.category,
      startsAt: hold.event.startsAt,
    },
  }));
}

/** Release expired holds before event inventory is shown to users. */
export async function expireAllTicketHolds() {
  const now = new Date();
  const expired = await prisma.ticketHold.findMany({ where: { expiresAt: { lte: now } }, select: { eventId: true } });
  for (const eventId of new Set(expired.map(({ eventId }) => eventId))) {
    await prisma.$transaction(async (tx) => {
      await lockEvent(tx, eventId);
      await expireHolds(tx, eventId, now);
    });
  }
}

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
    let event = await lockEvent(tx, eventId);
    await expireHolds(tx, eventId, now);
    event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    if (event.startsAt <= now) throw new HttpError(400, 'This event has already started');
    if ((await ticketsInUse(tx, userId, eventId, now)) + tickets > MAX_TICKETS_PER_EVENT) {
      throw new HttpError(409, 'You can book no more than 5 tickets for this event');
    }
    const claimed = await tx.event.updateMany({ where: { id: eventId, seatsAvailable: { gte: tickets } }, data: { seatsAvailable: { decrement: tickets } } });
    if (!claimed.count) throw new HttpError(409, `Only ${event.seatsAvailable} seat(s) available`);

    // Safe to read now: our own decrement holds the row lock until commit.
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
