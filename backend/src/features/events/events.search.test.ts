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

const search = (query: Record<string, string> = {}) =>
  request(app).get('/api/events/search').query(query).set('Authorization', user.auth);

const codes = (res: request.Response): string[] => res.body.events.map((e: { code: string }) => e.code);

/** A specific UTC time on the day that is `days` from now. */
function utcOnDay(days: number, hour: number, minute = 0): Date {
  const d = daysFromNow(days);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hour, minute));
}

describe('GET /api/events/search', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/events/search')).status).toBe(401);
  });

  it('matches name case-insensitively on a partial value', async () => {
    await makeEvent({ code: 'A', name: 'Rock Night' });
    await makeEvent({ code: 'B', name: 'Jazz Evening' });

    expect(codes(await search({ name: 'rock' }))).toEqual(['A']);
  });

  it('matches venue on a partial value', async () => {
    await makeEvent({ code: 'A', venue: 'City Arena' });
    await makeEvent({ code: 'B', venue: 'Beach Club' });

    expect(codes(await search({ venue: 'arena' }))).toEqual(['A']);
  });

  it('filters by category case-insensitively', async () => {
    await makeEvent({ code: 'A', category: 'concert' });
    await makeEvent({ code: 'B', category: 'sports' });

    expect(codes(await search({ category: 'CONCERT' }))).toEqual(['A']);
  });

  it('filters by price range, inclusive on both ends', async () => {
    await makeEvent({ code: 'LOW', price: 100 });
    await makeEvent({ code: 'MID', price: 500 });
    await makeEvent({ code: 'HIGH', price: 900 });

    expect(codes(await search({ minPrice: '100', maxPrice: '500' })).sort()).toEqual(['LOW', 'MID']);
    expect(codes(await search({ minPrice: '501' }))).toEqual(['HIGH']);
  });

  it('filters by date range', async () => {
    await makeEvent({ code: 'EARLY', startsAt: daysFromNow(3) });
    await makeEvent({ code: 'INSIDE', startsAt: daysFromNow(10) });
    await makeEvent({ code: 'LATE', startsAt: daysFromNow(20) });

    const res = await search({
      from: daysFromNow(5).toISOString(),
      to: daysFromNow(15).toISOString(),
    });

    expect(codes(res)).toEqual(['INSIDE']);
  });

  it('treats a date-only "to" as the end of that day', async () => {
    await makeEvent({ code: 'EVENING', startsAt: utcOnDay(5, 18) });
    await makeEvent({ code: 'NEXT-DAY', startsAt: utcOnDay(6, 0, 30) });

    const res = await search({ to: utcOnDay(5, 0).toISOString().slice(0, 10) });

    expect(codes(res)).toEqual(['EVENING']);
  });

  it('combines filters with AND', async () => {
    await makeEvent({ code: 'MATCH', name: 'Rock Night', category: 'concert', price: 300 });
    await makeEvent({ code: 'WRONG-CAT', name: 'Rock Night', category: 'sports', price: 300 });
    await makeEvent({ code: 'WRONG-PRICE', name: 'Rock Night', category: 'concert', price: 900 });

    const res = await search({ name: 'rock', category: 'concert', maxPrice: '500' });

    expect(codes(res)).toEqual(['MATCH']);
  });

  it('never returns past events, even when they match', async () => {
    await makeEvent({ code: 'PAST', name: 'Rock Night', startsAt: daysFromNow(-3) });
    await makeEvent({ code: 'FUTURE', name: 'Rock Night' });

    expect(codes(await search({ name: 'rock' }))).toEqual(['FUTURE']);
  });

  it('returns an empty list when nothing matches', async () => {
    await makeEvent({ code: 'A' });

    const res = await search({ name: 'nothing-like-this' });

    expect(res.status).toBe(200);
    expect(res.body.events).toEqual([]);
  });

  it('returns results soonest first', async () => {
    await makeEvent({ code: 'LATER', startsAt: daysFromNow(9) });
    await makeEvent({ code: 'SOONER', startsAt: daysFromNow(2) });

    expect(codes(await search())).toEqual(['SOONER', 'LATER']);
  });

  it.each([
    ['a non-numeric minPrice', { minPrice: 'abc' }],
    ['minPrice greater than maxPrice', { minPrice: '500', maxPrice: '100' }],
    ['an invalid "from" date', { from: 'next friday' }],
    ['"from" after "to"', { from: '2030-02-01', to: '2030-01-01' }],
  ])('rejects %s with 400', async (_label, query) => {
    expect((await search(query)).status).toBe(400);
  });
});
