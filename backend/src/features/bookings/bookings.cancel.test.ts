import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { resetDb } from '../../test/db.js';
import { createUserWithToken, daysFromNow, makeEvent } from '../../test/helpers.js';

let owner: Awaited<ReturnType<typeof createUserWithToken>>;
let other: Awaited<ReturnType<typeof createUserWithToken>>;
let admin: Awaited<ReturnType<typeof createUserWithToken>>;

beforeEach(async () => {
  await resetDb();
  owner = await createUserWithToken('USER', 'owner@example.com');
  other = await createUserWithToken('USER', 'other@example.com');
  admin = await createUserWithToken('ADMIN');
});
afterAll(() => prisma.$disconnect());

const cancel = (bookingId: string, auth = owner.auth) =>
  request(app).post(`/api/bookings/${bookingId}/cancel`).set('Authorization', auth);

/** Books through the real endpoint so seats are decremented too. */
async function bookViaApi(eventId: string, tickets: number): Promise<string> {
  const res = await request(app)
    .post(`/api/events/${eventId}/book`)
    .set('Authorization', owner.auth)
    .send({ tickets });
  expect(res.status).toBe(201);
  return res.body.booking.id as string;
}

const seatsOf = async (id: string) => (await prisma.event.findUniqueOrThrow({ where: { id } })).seatsAvailable;
const statusOf = async (id: string) => (await prisma.booking.findUniqueOrThrow({ where: { id } })).status;

describe('POST /api/bookings/:id/cancel', () => {
  it('requires authentication', async () => {
    const res = await request(app).post('/api/bookings/anything/cancel');
    expect(res.status).toBe(401);
  });

  it('lets the owner cancel: marks it cancelled and returns the seats', async () => {
    const event = await makeEvent({ seatsAvailable: 10 });
    const bookingId = await bookViaApi(event.id, 3);
    expect(await seatsOf(event.id)).toBe(7);

    const res = await cancel(bookingId);

    expect(res.status).toBe(200);
    expect(res.body.booking).toMatchObject({ id: bookingId, status: 'CANCELLED' });
    expect(res.body.booking.cancelledAt).toBeTruthy();
    expect(await seatsOf(event.id)).toBe(10);
    expect(await statusOf(bookingId)).toBe('CANCELLED');
  });

  it("forbids cancelling someone else's booking (403) and changes nothing", async () => {
    const event = await makeEvent({ seatsAvailable: 10 });
    const bookingId = await bookViaApi(event.id, 2);

    const res = await cancel(bookingId, other.auth);

    expect(res.status).toBe(403);
    expect(await statusOf(bookingId)).toBe('CONFIRMED');
    expect(await seatsOf(event.id)).toBe(8);
  });

  it("forbids even an admin from cancelling someone else's booking", async () => {
    const event = await makeEvent();
    const bookingId = await bookViaApi(event.id, 1);

    expect((await cancel(bookingId, admin.auth)).status).toBe(403);
  });

  it('rejects cancelling twice with 409 and does not return seats twice', async () => {
    const event = await makeEvent({ seatsAvailable: 10 });
    const bookingId = await bookViaApi(event.id, 4);
    await cancel(bookingId);

    const res = await cancel(bookingId);

    expect(res.status).toBe(409);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('rejects cancelling after the event has started (400)', async () => {
    const event = await makeEvent({ seatsAvailable: 10 });
    const bookingId = await bookViaApi(event.id, 2);
    await prisma.event.update({ where: { id: event.id }, data: { startsAt: daysFromNow(-1) } });

    const res = await cancel(bookingId);

    expect(res.status).toBe(400);
    expect(await statusOf(bookingId)).toBe('CONFIRMED');
    expect(await seatsOf(event.id)).toBe(8);
  });

  it('returns 404 for an unknown booking', async () => {
    expect((await cancel('does-not-exist')).status).toBe(404);
  });

  it('returns the seats only once when cancels arrive at the same time', async () => {
    const event = await makeEvent({ seatsAvailable: 10 });
    const bookingId = await bookViaApi(event.id, 4);

    const results = await Promise.all(Array.from({ length: 5 }, () => cancel(bookingId)));

    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(4);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('makes cancelled seats bookable again', async () => {
    const event = await makeEvent({ seatsAvailable: 2 });
    const bookingId = await bookViaApi(event.id, 2);
    await cancel(bookingId);

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', other.auth)
      .send({ tickets: 2 });

    expect(res.status).toBe(201);
  });
});
