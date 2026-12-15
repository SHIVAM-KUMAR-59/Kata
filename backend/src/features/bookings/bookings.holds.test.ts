import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { resetDb } from '../../test/db.js';
import { createUserWithToken, makeEvent } from '../../test/helpers.js';

let user: Awaited<ReturnType<typeof createUserWithToken>>;

beforeEach(async () => {
  await resetDb();
  user = await createUserWithToken('USER');
});
afterAll(() => prisma.$disconnect());

const seatsOf = async (id: string) => (await prisma.event.findUniqueOrThrow({ where: { id } })).seatsAvailable;
const hold = (eventId: string, tickets: number, auth = user.auth) =>
  request(app).post(`/api/events/${eventId}/hold`).set('Authorization', auth).send({ tickets });
const book = (eventId: string, tickets: number, auth = user.auth) =>
  request(app).post(`/api/events/${eventId}/book`).set('Authorization', auth).send({ tickets });

describe('ticket holds', () => {
  it('reserves seats for other users and reports an expiry time', async () => {
    const event = await makeEvent({ seatsAvailable: 8 });

    const held = await hold(event.id, 3);

    expect(held.status).toBe(201);
    expect(held.body.hold).toMatchObject({ eventId: event.id, userId: user.user.id, tickets: 3 });
    expect(new Date(held.body.hold.expiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(await seatsOf(event.id)).toBe(5);
    const other = await createUserWithToken('USER', 'other@example.com');
    expect((await book(event.id, 5, other.auth)).status).toBe(201);
    expect(await seatsOf(event.id)).toBe(0);
  });

  it('counts confirmed bookings and active holds together toward the five ticket limit', async () => {
    const event = await makeEvent({ seatsAvailable: 10 });
    expect((await book(event.id, 3)).status).toBe(201);

    const held = await hold(event.id, 3);

    expect(held.status).toBe(409);
    expect(held.body.error.message).toMatch(/5 tickets/i);
    expect(await seatsOf(event.id)).toBe(7);
  });

  it('releases held seats so another user can book them', async () => {
    const event = await makeEvent({ seatsAvailable: 8 });
    const held = await hold(event.id, 3);

    const released = await request(app)
      .post(`/api/bookings/holds/${held.body.hold.id}/release`)
      .set('Authorization', user.auth);

    expect(released.status).toBe(200);
    expect(await seatsOf(event.id)).toBe(8);
    const other = await createUserWithToken('USER', 'other@example.com');
    expect((await book(event.id, 5, other.auth)).status).toBe(201);
    expect(await seatsOf(event.id)).toBe(3);
  });

  it('converts an owned hold to a booking without claiming those seats twice', async () => {
    const event = await makeEvent({ seatsAvailable: 8, price: 100 });
    const held = await hold(event.id, 3);

    const booked = await request(app)
      .post(`/api/bookings/holds/${held.body.hold.id}/book`)
      .set('Authorization', user.auth);

    expect(booked.status).toBe(201);
    expect(booked.body.booking).toMatchObject({ eventId: event.id, tickets: 3, totalPrice: 300 });
    expect(await seatsOf(event.id)).toBe(5);
    expect(await prisma.booking.count({ where: { userId: user.user.id, eventId: event.id } })).toBe(1);
  });

  it('lists only the caller’s active holds with their event details', async () => {
    const event = await makeEvent({ name: 'Holdable show' });
    await hold(event.id, 2);
    const other = await createUserWithToken('USER', 'other@example.com');

    const response = await request(app).get('/api/bookings/holds').set('Authorization', user.auth);

    expect(response.status).toBe(200);
    expect(response.body.holds).toHaveLength(1);
    expect(response.body.holds[0]).toMatchObject({ userId: user.user.id, eventId: event.id, tickets: 2 });
    expect(response.body.holds[0].event.name).toBe('Holdable show');
    expect((await request(app).get('/api/bookings/holds').set('Authorization', other.auth)).body.holds).toEqual([]);
  });

  it('converts a hold only once when two booking requests race', async () => {
    const event = await makeEvent({ seatsAvailable: 5 });
    const held = await hold(event.id, 2);
    const convert = () => request(app).post(`/api/bookings/holds/${held.body.hold.id}/book`).set('Authorization', user.auth);

    const results = await Promise.all([convert(), convert()]);

    expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(await prisma.booking.count({ where: { userId: user.user.id, eventId: event.id } })).toBe(1);
    expect(await seatsOf(event.id)).toBe(3);
  });
});
