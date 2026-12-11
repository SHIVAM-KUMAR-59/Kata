import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { env } from '../../config/env.js';
import { errorHandler } from '../../lib/error-handler.js';
import { authenticate, requireAdmin } from './auth.middleware.test.js';

// A tiny app that exercises the middleware in isolation.
const testApp = express();
testApp.get('/protected', authenticate, (req, res) => {
  res.json({ user: req.user });
});
testApp.get('/admin-only', authenticate, requireAdmin, (_req, res) => {
  res.json({ ok: true });
});
testApp.use(errorHandler);

function tokenFor(role: 'USER' | 'ADMIN', overrides: { secret?: string; expiresIn?: number } = {}) {
  return jwt.sign({ role }, overrides.secret ?? env.JWT_SECRET, {
    subject: 'user-123',
    expiresIn: overrides.expiresIn ?? 3600,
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
    const forged = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: 'user-123', role: 'ADMIN' })}.`;
    const res = await request(testApp).get('/protected').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });

  it('accepts a valid token and attaches the user to the request', async () => {
    const res = await request(testApp)
      .get('/protected')
      .set('Authorization', `Bearer ${tokenFor('USER')}`);

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: 'user-123', role: 'USER' });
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
});
