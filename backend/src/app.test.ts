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
