import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { resetDb } from '../../test/db.js';
import { createUserWithToken, daysFromNow, makeEvent } from '../../test/helpers.js';

const validEvent = () => ({
  code: 'ROCK-2027',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert',
  startsAt: daysFromNow(10).toISOString(),
  price: 1499.5,
  seatsAvailable: 200,
});

let admin: Awaited<ReturnType<typeof createUserWithToken>>;
let user: Awaited<ReturnType<typeof createUserWithToken>>;

beforeEach(async () => {
  await resetDb();
  admin = await createUserWithToken('ADMIN');
  user = await createUserWithToken('USER');
});
afterAll(() => prisma.$disconnect());

describe('POST /api/events', () => {
  it('requires authentication', async () => {
    expect((await request(app).post('/api/events').send(validEvent())).status).toBe(401);
  });

  it('forbids regular users', async () => {
    const res = await request(app).post('/api/events').set('Authorization', user.auth).send(validEvent());
    expect(res.status).toBe(403);
  });

  it('lets an admin create an event', async () => {
    const res = await request(app).post('/api/events').set('Authorization', admin.auth).send(validEvent());

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      code: 'ROCK-2027',
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'concert',
      price: 1499.5,
      seatsAvailable: 200,
    });
    expect(res.body.event.id).toBeTruthy();
  });

  it('normalizes the event code to uppercase', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', admin.auth)
      .send({ ...validEvent(), code: '  rock-2027 ' });

    expect(res.status).toBe(201);
    expect(res.body.event.code).toBe('ROCK-2027');
  });

  it('rejects a duplicate event code with 409 and a clear message', async () => {
    await request(app).post('/api/events').set('Authorization', admin.auth).send(validEvent());
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', admin.auth)
      .send({ ...validEvent(), code: 'rock-2027', name: 'Another' });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/code/i);
    expect(await prisma.event.count()).toBe(1);
  });

  it('allows a start time in the past (such an event simply cannot be booked)', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', admin.auth)
      .send({ ...validEvent(), startsAt: daysFromNow(-1).toISOString() });

    expect(res.status).toBe(201);
  });

  it.each([
    ['a negative price', { price: -5 }],
    ['a price with 3 decimals', { price: 10.123 }],
    ['negative seats', { seatsAvailable: -1 }],
    ['fractional seats', { seatsAvailable: 1.5 }],
    ['a missing name', { name: undefined }],
    ['an invalid date string', { startsAt: 'next friday' }],
  ])('rejects %s with 400', async (_label, patch) => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', admin.auth)
      .send({ ...validEvent(), ...patch });

    expect(res.status).toBe(400);
    expect(await prisma.event.count()).toBe(0);
  });
});

describe('GET /api/events', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/events')).status).toBe(401);
  });

  it('returns only upcoming events, soonest first', async () => {
    await makeEvent({ code: 'LATER', startsAt: daysFromNow(20) });
    await makeEvent({ code: 'SOON', startsAt: daysFromNow(2) });
    await makeEvent({ code: 'PAST', startsAt: daysFromNow(-2) });

    const res = await request(app).get('/api/events').set('Authorization', user.auth);

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { code: string }) => e.code)).toEqual(['SOON', 'LATER']);
  });
});

describe('PUT /api/events/:id', () => {
  it('forbids regular users', async () => {
    const event = await makeEvent();
    const res = await request(app).put(`/api/events/${event.id}`).set('Authorization', user.auth).send({ name: 'X' });
    expect(res.status).toBe(403);
  });

  it('lets an admin update details', async () => {
    const event = await makeEvent();
    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', admin.auth)
      .send({ name: 'Renamed', price: 750 });

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ name: 'Renamed', price: 750, venue: 'Main Hall' });
  });

  it('does not let PUT change seatsAvailable', async () => {
    const event = await makeEvent({ seatsAvailable: 100 });
    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', admin.auth)
      .send({ name: 'Renamed', seatsAvailable: 5000 });

    expect(res.status).toBe(200);
    expect(res.body.event.seatsAvailable).toBe(100);
  });

  it('allows an event to keep its own code', async () => {
    const event = await makeEvent({ code: 'KEEP-1' });
    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', admin.auth)
      .send({ code: 'keep-1', name: 'Same code' });

    expect(res.status).toBe(200);
  });

  it('rejects changing to a code another event uses with 409', async () => {
    await makeEvent({ code: 'TAKEN' });
    const event = await makeEvent({ code: 'MINE' });
    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', admin.auth)
      .send({ code: 'TAKEN' });

    expect(res.status).toBe(409);
    expect((await prisma.event.findUnique({ where: { id: event.id } }))?.code).toBe('MINE');
  });

  it('returns 404 for an unknown event', async () => {
    const res = await request(app).put('/api/events/does-not-exist').set('Authorization', admin.auth).send({ name: 'X' });
    expect(res.status).toBe(404);
  });

  it('rejects an empty update with 400', async () => {
    const event = await makeEvent();
    const res = await request(app).put(`/api/events/${event.id}`).set('Authorization', admin.auth).send({});
    expect(res.status).toBe(400);
  });

  it('allows moving the start time to the past', async () => {
    const event = await makeEvent();
    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', admin.auth)
      .send({ startsAt: daysFromNow(-3).toISOString() });

    expect(res.status).toBe(200);
  });
});

describe('DELETE /api/events/:id', () => {
  it('forbids regular users', async () => {
    const event = await makeEvent();
    expect((await request(app).delete(`/api/events/${event.id}`).set('Authorization', user.auth)).status).toBe(403);
  });

  it('lets an admin delete an event', async () => {
    const event = await makeEvent();
    const res = await request(app).delete(`/api/events/${event.id}`).set('Authorization', admin.auth);

    expect(res.status).toBe(204);
    expect(await prisma.event.count()).toBe(0);
  });

  it('returns 404 for an unknown event', async () => {
    expect((await request(app).delete('/api/events/nope').set('Authorization', admin.auth)).status).toBe(404);
  });

  it('refuses to delete an event that has bookings (409)', async () => {
    const event = await makeEvent();
    await prisma.booking.create({
      data: { userId: user.user.id, eventId: event.id, tickets: 1, totalPrice: 500 },
    });

    const res = await request(app).delete(`/api/events/${event.id}`).set('Authorization', admin.auth);

    expect(res.status).toBe(409);
    expect(await prisma.event.count()).toBe(1);
  });
});
