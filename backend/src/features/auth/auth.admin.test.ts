import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { resetDb } from '../../test/db.js';
import { ensureAdmin } from './auth.service.js';

const adminInput = { name: 'Root Admin', email: 'admin@example.com', password: 'AdminPass123' };

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe('ensureAdmin (seed)', () => {
  it('creates an ADMIN who can log in', async () => {
    await ensureAdmin(adminInput);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: adminInput.email, password: adminInput.password });

    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('ADMIN');
  });

  it('is idempotent: running twice leaves a single user', async () => {
    await ensureAdmin(adminInput);
    await ensureAdmin(adminInput);

    expect(await prisma.user.count({ where: { email: adminInput.email } })).toBe(1);
  });

  it('promotes an existing user without changing their password', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ ...adminInput, password: 'OriginalPass1' });

    await ensureAdmin({ ...adminInput, password: 'DifferentPass2' });

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: adminInput.email, password: 'OriginalPass1' });
    expect(login.status).toBe(200);
    expect(login.body.user.role).toBe('ADMIN');
  });
});
