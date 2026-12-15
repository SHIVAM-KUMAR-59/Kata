import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { resetDb } from '../../test/db.js';
import { createUserWithToken, daysFromNow, makeEvent } from '../../test/helpers.js';

let user: Awaited<ReturnType<typeof createUserWithToken>>;

beforeEach(async () => {
  await resetDb();
  user = await createUserWithToken('USER');
});
afterAll(() => prisma.$disconnect());

const book = (eventId: string, body: unknown, auth = user.auth) =>
  request(app).post(`/api/events/${eventId}/book`).set('Authorization', auth).send(body as object);

const seatsOf = async (id: string) => (await prisma.event.findUniqueOrThrow({ where: { id } })).seatsAvailable;

describe('POST /api/events/:id/book', () => {
  it('requires authentication', async () => {
    const event = await makeEvent();
    const res = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });
    expect(res.status).toBe(401);
  });

  it('books tickets, decreases seats and stores the booking record', async () => {
    const event = await makeEvent({ seatsAvailable: 10, price: 500 });

    const res = await book(event.id, { tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      eventId: event.id,
      userId: user.user.id,
      tickets: 3,
      totalPrice: 1500,
      status: 'CONFIRMED',
    });
    expect(res.body.booking.id).toBeTruthy();
    expect(res.body.booking.bookedAt).toBeTruthy();
    expect(await seatsOf(event.id)).toBe(7);

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: res.body.booking.id } });
    expect(stored.userId).toBe(user.user.id);
    expect(Number(stored.totalPrice)).toBe(1500);
  });

  it('computes the total exactly, without floating point drift', async () => {
    const event = await makeEvent({ price: 10.1 });

    const res = await book(event.id, { tickets: 3 });

    expect(res.body.booking.totalPrice).toBe(30.3);
  });

  it('allows booking exactly the remaining seats', async () => {
    const event = await makeEvent({ seatsAvailable: 4 });

    expect((await book(event.id, { tickets: 4 })).status).toBe(201);
    expect(await seatsOf(event.id)).toBe(0);
  });

  it('allows a user to book exactly five tickets for an event', async () => {
    const event = await makeEvent({ seatsAvailable: 10 });

    const res = await book(event.id, { tickets: 5 });

    expect(res.status).toBe(201);
    expect(await seatsOf(event.id)).toBe(5);
  });

  it('rejects a single booking of more than five tickets', async () => {
    const event = await makeEvent({ seatsAvailable: 10 });

    const res = await book(event.id, { tickets: 6 });

    expect(res.status).toBe(400);
    expect(await seatsOf(event.id)).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('limits the combined confirmed bookings for a user and event to five tickets', async () => {
    const event = await makeEvent({ seatsAvailable: 10 });
    expect((await book(event.id, { tickets: 3 })).status).toBe(201);

    const res = await book(event.id, { tickets: 3 });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/5 tickets/i);
    expect(await seatsOf(event.id)).toBe(7);
    expect(await prisma.booking.aggregate({ _sum: { tickets: true } })).toMatchObject({ _sum: { tickets: 3 } });
  });

  it('does not count cancelled bookings toward the five-ticket limit', async () => {
    const event = await makeEvent({ seatsAvailable: 10 });
    const first = await book(event.id, { tickets: 3 });
    await request(app).post(`/api/bookings/${first.body.booking.id}/cancel`).set('Authorization', user.auth);

    const res = await book(event.id, { tickets: 5 });

    expect(res.status).toBe(201);
  });

  it('applies the five-ticket limit separately to each event and user', async () => {
    const event = await makeEvent({ seatsAvailable: 20 });
    const otherEvent = await makeEvent({ seatsAvailable: 20 });
    expect((await book(event.id, { tickets: 5 })).status).toBe(201);
    expect((await book(otherEvent.id, { tickets: 5 })).status).toBe(201);
    const otherUser = await createUserWithToken('USER', 'second-user@example.com');

    expect((await book(event.id, { tickets: 5, }, otherUser.auth)).status).toBe(201);
  });

  it('keeps the price paid even if the event price changes later', async () => {
    const event = await makeEvent({ price: 200 });
    const res = await book(event.id, { tickets: 2 });

    await prisma.event.update({ where: { id: event.id }, data: { price: 999 } });

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: res.body.booking.id } });
    expect(Number(stored.totalPrice)).toBe(400);
  });

  it.each([
    ['zero tickets', { tickets: 0 }],
    ['negative tickets', { tickets: -2 }],
    ['fractional tickets', { tickets: 1.5 }],
    ['tickets as a string', { tickets: '2' }],
    ['an absurdly large ticket count', { tickets: 1_000_001 }],
    ['a missing tickets field', {}],
  ])('rejects %s with 400 and leaves seats unchanged', async (_label, body) => {
    const event = await makeEvent({ seatsAvailable: 50 });

    const res = await book(event.id, body);

    expect(res.status).toBe(400);
    expect(await seatsOf(event.id)).toBe(50);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects more tickets than seats available with 409 and leaves seats unchanged', async () => {
    const event = await makeEvent({ seatsAvailable: 2 });

    const res = await book(event.id, { tickets: 3 });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/seat/i);
    expect(await seatsOf(event.id)).toBe(2);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects a sold-out event with 409', async () => {
    const event = await makeEvent({ seatsAvailable: 0 });
    expect((await book(event.id, { tickets: 1 })).status).toBe(409);
  });

  it('rejects an event that has already started with 400', async () => {
    const event = await makeEvent({ startsAt: daysFromNow(-1), seatsAvailable: 10 });

    const res = await book(event.id, { tickets: 1 });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/started|passed|past/i);
    expect(await seatsOf(event.id)).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('returns 404 for an unknown event', async () => {
    expect((await book('does-not-exist', { tickets: 1 })).status).toBe(404);
  });

  it('never oversells when many bookings arrive at once', async () => {
    const event = await makeEvent({ seatsAvailable: 5 });

    const results = await Promise.all(Array.from({ length: 10 }, () => book(event.id, { tickets: 1 })));

    const succeeded = results.filter((r) => r.status === 201).length;
    const rejected = results.filter((r) => r.status === 409).length;
    expect(succeeded).toBe(5);
    expect(rejected).toBe(5);
    expect(await seatsOf(event.id)).toBe(0);
    expect(await prisma.booking.count()).toBe(5);
  });

  it('rejects more than five tickets in one booking', async () => {
    const event = await makeEvent({ seatsAvailable: 100, price: 200 });

    const res = await book(event.id, { tickets: 25 });

    expect(res.status).toBe(400);
    expect(await seatsOf(event.id)).toBe(100);
  });

  it('handles a large order total without overflowing within the five-ticket limit', async () => {
    const event = await makeEvent({ seatsAvailable: 5, price: 1_000_000 });

    const res = await book(event.id, { tickets: 5 });

    expect(res.status).toBe(201);
    expect(res.body.booking.totalPrice).toBe(5_000_000);
  });

  it('rejects booking an event that an admin created with a past start time', async () => {
    const admin = await createUserWithToken('ADMIN');
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', admin.auth)
      .send({
        code: 'OLD-1',
        name: 'Old Show',
        venue: 'Hall',
        category: 'concert',
        startsAt: daysFromNow(-1).toISOString(),
        price: 100,
        seatsAvailable: 10,
      });
    expect(created.status).toBe(201);

    const res = await book(created.body.event.id, { tickets: 1 });

    expect(res.status).toBe(400);
    expect(await seatsOf(created.body.event.id)).toBe(10);
  });

  it('returns 401 instead of a server error when the account behind the token no longer exists', async () => {
    const event = await makeEvent({ seatsAvailable: 10 });
    await prisma.user.delete({ where: { id: user.user.id } });

    const res = await book(event.id, { tickets: 1 });

    expect(res.status).toBe(401);
    expect(await seatsOf(event.id)).toBe(10);
  });
});
