import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../../config/env.js';
import { errorHandler } from '../../lib/error-handler.js';
import { prisma } from '../../lib/prisma.js';
import { resetDb } from '../../test/db.js';
import { authenticate, requireAdmin } from './auth.middleware.js';

// A tiny app that exercises the middleware in isolation.
const testApp = express();
testApp.get('/protected', authenticate, (req, res) => {
  res.json({ user: req.user });
});
testApp.get('/admin-only', authenticate, requireAdmin, (_req, res) => {
  res.json({ ok: true });
});
testApp.use(errorHandler);

const USER_ID = 'user-123';
const ADMIN_ID = 'admin-123';

beforeEach(async () => {
  await resetDb();
  await prisma.user.createMany({
    data: [
      { id: USER_ID, name: 'Test User', email: 'user@example.com', passwordHash: 'unused', role: 'USER' },
      { id: ADMIN_ID, name: 'Test Admin', email: 'admin@example.com', passwordHash: 'unused', role: 'ADMIN' },
    ],
  });
});
afterAll(() => prisma.$disconnect());

interface TokenOptions {
  secret?: string;
  expiresIn?: number;
  subject?: string;
}

function tokenFor(role: 'USER' | 'ADMIN', options: TokenOptions = {}) {
  return jwt.sign({ role }, options.secret ?? env.JWT_SECRET, {
    subject: options.subject ?? (role === 'ADMIN' ? ADMIN_ID : USER_ID),
    expiresIn: options.expiresIn ?? 3600,
  });
}

describe('authenticate', () => {
  it('rejects a request with no Authorization header', async () => {
    const res = await request(testApp).get('/protected');
    expect(res.status).toBe(401);
  });

  it('rejects a non-Bearer scheme', async () => {
    const res = await request(testApp).get('/protected').set('Authorization', 'Basic abc123');
    expect(res.status).toBe(401);
  });

  it('rejects a garbage token', async () => {
    const res = await request(testApp).get('/protected').set('Authorization', 'Bearer not.a.jwt');
    expect(res.status).toBe(401);
  });

  it('rejects an expired token', async () => {
    const token = tokenFor('USER', { expiresIn: -10 });
    const res = await request(testApp).get('/protected').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });

  it('rejects a token signed with a different secret', async () => {
    const token = tokenFor('USER', { secret: 'another-secret-that-is-at-least-32-chars' });
    const res = await request(testApp).get('/protected').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });

  it('rejects an unsigned token using alg "none"', async () => {
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const forged = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: USER_ID, role: 'ADMIN' })}.`;
    const res = await request(testApp).get('/protected').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });

  it('accepts a valid token and attaches the user to the request', async () => {
    const res = await request(testApp)
      .get('/protected')
      .set('Authorization', `Bearer ${tokenFor('USER')}`);

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: USER_ID, role: 'USER' });
  });

  it('rejects a valid token whose account no longer exists', async () => {
    await prisma.user.delete({ where: { id: USER_ID } });

    const res = await request(testApp)
      .get('/protected')
      .set('Authorization', `Bearer ${tokenFor('USER')}`);

    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/no longer exists/i);
  });
});

describe('requireAdmin', () => {
  it('returns 401 when there is no token', async () => {
    const res = await request(testApp).get('/admin-only');
    expect(res.status).toBe(401);
  });

  it('returns 403 for a regular user', async () => {
    const res = await request(testApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${tokenFor('USER')}`);
    expect(res.status).toBe(403);
  });

  it('allows an admin', async () => {
    const res = await request(testApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${tokenFor('ADMIN')}`);
    expect(res.status).toBe(200);
  });

  it('uses the role stored in the database, not the one claimed in the token', async () => {
    // The token claims ADMIN, but the account behind it is a regular user.
    const token = tokenFor('ADMIN', { subject: USER_ID });

    const res = await request(testApp).get('/admin-only').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('applies a demotion immediately, even to a token issued earlier', async () => {
    const token = tokenFor('ADMIN');
    await prisma.user.update({ where: { id: ADMIN_ID }, data: { role: 'USER' } });

    const res = await request(testApp).get('/admin-only').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });
});
