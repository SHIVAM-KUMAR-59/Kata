import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { Role, BookingStatus } from '../generated/prisma/enums.js';
import { prisma } from '../lib/prisma.js';

/** Inserts a user directly and returns it with a valid bearer token. */
export async function createUserWithToken(role: Role = 'USER', email = `${role.toLowerCase()}@example.com`) {
  const user = await prisma.user.create({
    data: { name: `Test ${role}`, email, passwordHash: 'not-used-in-these-tests', role },
  });
  const token = jwt.sign({ role }, env.JWT_SECRET, { subject: user.id, expiresIn: 3600 });
  return { user, token, auth: `Bearer ${token}` };
}

export const daysFromNow = (days: number): Date => new Date(Date.now() + days * 86_400_000);

/** Inserts an event directly (bypasses validation, so it can create past events). */
export function makeEvent(overrides: Partial<Parameters<typeof prisma.event.create>[0]['data']> = {}) {
  return prisma.event.create({
    data: {
      code: `EVT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      name: 'Sample Event',
      venue: 'Main Hall',
      category: 'concert',
      startsAt: daysFromNow(7),
      price: 500,
      seatsAvailable: 100,
      ...overrides,
    },
  });
}

/** Inserts a booking directly (does not touch seats). */
export function makeBooking(
  userId: string,
  eventId: string,
  overrides: { tickets?: number; totalPrice?: number; status?: BookingStatus; bookedAt?: Date } = {},
) {
  return prisma.booking.create({
    data: { userId, eventId, tickets: 2, totalPrice: 1000, ...overrides },
  });
}
