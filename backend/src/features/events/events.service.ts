import type { Event } from '../../generated/prisma/client.js';
import { HttpError } from '../../lib/http-error.js';
import { prisma } from '../../lib/prisma.js';
import { prismaErrorCode } from '../../lib/prisma-errors.js';
import type { CreateEventInput, UpdateEventInput } from './events.validation.js';

/** Public shape of an event. Converts the Decimal price to a plain number. */
export function toEventDto(event: Event) {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt,
    price: Number(event.price),
    seatsAvailable: event.seatsAvailable,
  };
}
export type EventDto = ReturnType<typeof toEventDto>;

const DUPLICATE_CODE = 'An event with this code already exists';

export async function createEvent(input: CreateEventInput): Promise<EventDto> {
  try {
    return toEventDto(await prisma.event.create({ data: input }));
  } catch (error) {
    if (prismaErrorCode(error) === 'P2002') throw new HttpError(409, DUPLICATE_CODE);
    throw error;
  }
}

/** Events that have not started yet, soonest first. */
export async function listUpcomingEvents(): Promise<EventDto[]> {
  const events = await prisma.event.findMany({
    where: { startsAt: { gt: new Date() } },
    orderBy: { startsAt: 'asc' },
  });
  return events.map(toEventDto);
}

export async function updateEvent(id: string, input: UpdateEventInput): Promise<EventDto> {
  try {
    const data = {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.code !== undefined ? { code: input.code } : {}),
      ...(input.venue !== undefined ? { venue: input.venue } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
      ...(input.price !== undefined ? { price: input.price } : {}),
    };
    return toEventDto(await prisma.event.update({ where: { id }, data }));
  } catch (error) {
    const code = prismaErrorCode(error);
    if (code === 'P2002') throw new HttpError(409, DUPLICATE_CODE);
    if (code === 'P2025') throw new HttpError(404, 'Event not found');
    throw error;
  }
}

export async function deleteEvent(id: string): Promise<void> {
  try {
    await prisma.event.delete({ where: { id } });
  } catch (error) {
    const code = prismaErrorCode(error);
    if (code === 'P2025') throw new HttpError(404, 'Event not found');
    // The FK is ON DELETE RESTRICT, so the database refuses to orphan bookings.
    if (code === 'P2003') throw new HttpError(409, 'Event has bookings and cannot be deleted');
    throw error;
  }
}
