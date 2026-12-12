import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from './app.js';
import { env } from './config/env.js';

describe('app-level error handling', () => {
  it('returns 400 for a malformed JSON body', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBeTruthy();
  });

  it('returns a JSON 404 for an unknown route', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBeTruthy();
  });
});

it('allows the configured frontend origin via CORS', async () => {
  const res = await request(app)
    .options('/api/events')
    .set('Origin', env.CORS_ORIGIN)
    .set('Access-Control-Request-Method', 'GET')
    .set('Access-Control-Request-Headers', 'authorization,content-type');

  expect(res.headers['access-control-allow-origin']).toBe(env.CORS_ORIGIN);
});

it('does not allow other origins', async () => {
  const res = await request(app)
    .options('/api/events')
    .set('Origin', 'https://evil.example')
    .set('Access-Control-Request-Method', 'GET');

  expect(res.headers['access-control-allow-origin']).toBeUndefined();
});

it('sets security headers', async () => {
  const res = await request(app).get('/api/health');

  expect(res.headers['x-content-type-options']).toBe('nosniff');
});

it('returns 413 for an oversized request body', async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .set('Content-Type', 'application/json')
    .send(JSON.stringify({ email: 'a@example.com', password: 'x'.repeat(200_000) }));

  expect(res.status).toBe(413);
  expect(res.body.error.message).toMatch(/too large/i);
});
