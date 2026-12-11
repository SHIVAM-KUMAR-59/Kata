import { registerSchema } from '../features/auth/auth.validation.js';
import { ensureAdmin } from '../features/auth/auth.service.js';
import { parseOrThrow } from '../lib/validate.js';
import { prisma } from '../lib/prisma.js';

async function main(): Promise<void> {
  const input = parseOrThrow(registerSchema, {
    name: process.env['ADMIN_NAME'] ?? 'Admin',
    email: process.env['ADMIN_EMAIL'],
    password: process.env['ADMIN_PASSWORD'],
  });
  const admin = await ensureAdmin(input);
  console.log(`Admin ready: ${admin.email}`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
