import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { resetDb } from '../../test/db.js';
import { createUserWithToken, daysFromNow, makeBooking, makeEvent } from '../../test/helpers.js';

let me: Awaited<ReturnType<typeof createUserWithToken>>;
let other: Awaited<ReturnType<typeof createUserWithToken>>;

beforeEach(async () => {
  await resetDb();
  me = await createUserWithToken('USER', 'me@example.com');
  other = await createUserWithToken('USER', 'other@example.com');
});
afterAll(() => prisma.$disconnect());

const getMine = () => request(app).get('/api/bookings/me').set('Authorization', me.auth);

describe('GET /api/bookings/me', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/bookings/me')).status).toBe(401);
  });

  it('returns an empty list when the user has no bookings', async () => {
    const res = await getMine();

    expect(res.status).toBe(200);
    expect(res.body.bookings).toEqual([]);
  });

  it('returns only my bookings, newest first, with event details', async () => {
    const event = await makeEvent({ code: 'MINE', name: 'Rock Night', venue: 'City Arena' });
    const older = await makeBooking(me.user.id, event.id, { bookedAt: daysFromNow(-3), tickets: 1, totalPrice: 500 });
    const newer = await makeBooking(me.user.id, event.id, { bookedAt: daysFromNow(-1), tickets: 2, totalPrice: 1000 });
    await makeBooking(other.user.id, event.id);

    const res = await getMine();

    expect(res.status).toBe(200);
    expect(res.body.bookings.map((b: { id: string }) => b.id)).toEqual([newer.id, older.id]);
    expect(res.body.bookings[0]).toMatchObject({
      tickets: 2,
      totalPrice: 1000,
      status: 'CONFIRMED',
      event: { id: event.id, code: 'MINE', name: 'Rock Night', venue: 'City Arena' },
    });
  });

  it('sets canCancel only for confirmed bookings on events that have not started', async () => {
    const upcoming = await makeEvent({ code: 'UP' });
    const started = await makeEvent({ code: 'STARTED', startsAt: daysFromNow(-1) });
    const active = await makeBooking(me.user.id, upcoming.id);
    const cancelled = await makeBooking(me.user.id, upcoming.id, { status: 'CANCELLED' });
    const past = await makeBooking(me.user.id, started.id);

    const res = await getMine();
    const canCancel = (id: string) => res.body.bookings.find((b: { id: string }) => b.id === id).canCancel;

    expect(canCancel(active.id)).toBe(true);
    expect(canCancel(cancelled.id)).toBe(false);
    expect(canCancel(past.id)).toBe(false);
  });
});
