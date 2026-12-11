import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { resetDb } from '../../test/db.js';
import { createUserWithToken, makeEvent } from '../../test/helpers.js';

let admin: Awaited<ReturnType<typeof createUserWithToken>>;
let user: Awaited<ReturnType<typeof createUserWithToken>>;

beforeEach(async () => {
  await resetDb();
  admin = await createUserWithToken('ADMIN');
  user = await createUserWithToken('USER');
});
afterAll(() => prisma.$disconnect());

const addSeats = (eventId: string, body: unknown, auth = admin.auth) =>
  request(app).post(`/api/events/${eventId}/add-seats`).set('Authorization', auth).send(body as object);

const seatsOf = async (id: string) => (await prisma.event.findUniqueOrThrow({ where: { id } })).seatsAvailable;

describe('POST /api/events/:id/add-seats', () => {
  it('requires authentication', async () => {
    const event = await makeEvent();
    const res = await request(app).post(`/api/events/${event.id}/add-seats`).send({ seats: 5 });
    expect(res.status).toBe(401);
  });

  it('forbids regular users', async () => {
    const event = await makeEvent({ seatsAvailable: 10 });

    expect((await addSeats(event.id, { seats: 5 }, user.auth)).status).toBe(403);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('lets an admin add seats', async () => {
    const event = await makeEvent({ seatsAvailable: 100 });

    const res = await addSeats(event.id, { seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.event.seatsAvailable).toBe(150);
    expect(await seatsOf(event.id)).toBe(150);
  });

  it('returns 404 for an unknown event', async () => {
    expect((await addSeats('does-not-exist', { seats: 5 })).status).toBe(404);
  });

  it.each([
    ['zero seats', { seats: 0 }],
    ['negative seats', { seats: -5 }],
    ['fractional seats', { seats: 2.5 }],
    ['seats as a string', { seats: '10' }],
    ['a missing seats field', {}],
    ['more than the per-request limit', { seats: 10_001 }],
  ])('rejects %s with 400 and leaves seats unchanged', async (_label, body) => {
    const event = await makeEvent({ seatsAvailable: 10 });

    expect((await addSeats(event.id, body)).status).toBe(400);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('counts every addition when several arrive at once', async () => {
    const event = await makeEvent({ seatsAvailable: 0 });

    await Promise.all(Array.from({ length: 5 }, () => addSeats(event.id, { seats: 10 })));

    expect(await seatsOf(event.id)).toBe(50);
  });

  it('lets users book a previously sold-out event after seats are added', async () => {
    const event = await makeEvent({ seatsAvailable: 0 });
    await addSeats(event.id, { seats: 3 });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', user.auth)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
  });
});
