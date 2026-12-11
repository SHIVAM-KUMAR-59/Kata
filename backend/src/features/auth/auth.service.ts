import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env.js';
import type { User } from '../../generated/prisma/client.js';
import { HttpError } from '../../lib/http-error.js';
import { prisma } from '../../lib/prisma.js';
import type { LoginInput, RegisterInput } from './auth.validation.js';

const BCRYPT_ROUNDS = 10;
// Compared against when the email is unknown, so response time doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

export type PublicUser = Pick<User, 'id' | 'name' | 'email' | 'role' | 'createdAt'>;

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}

type ExpiresIn = NonNullable<SignOptions['expiresIn']>;

function signToken(user: User): string {
  return jwt.sign({ role: user.role }, env.JWT_SECRET, {
    subject: user.id,
    expiresIn: env.JWT_EXPIRES_IN as ExpiresIn,
  });
}

/** Creates a regular USER. Admins are only created through the seed script. */
export async function registerUser(input: RegisterInput): Promise<PublicUser> {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  try {
    const user = await prisma.user.create({
      data: { name: input.name, email: input.email, passwordHash },
    });
    return toPublicUser(user);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new HttpError(409, 'An account with this email already exists');
    }
    throw error;
  }
}

/** Verifies credentials and returns a signed JWT plus the public user. */
export async function loginUser(input: LoginInput): Promise<{ token: string; user: PublicUser }> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const passwordMatches = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !passwordMatches) {
    // Same message for unknown email and wrong password
    throw new HttpError(401, 'Invalid email or password');
  }
  return { token: signToken(user), user: toPublicUser(user) };
}

/**
 * Creates an ADMIN, or promotes an existing user to ADMIN.
 * An existing user's password is never changed, so re-running the seed is safe.
 */
export async function ensureAdmin(input: RegisterInput): Promise<PublicUser> {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const user = await prisma.user.upsert({
    where: { email: input.email },
    create: { name: input.name, email: input.email, passwordHash, role: 'ADMIN' },
    update: { role: 'ADMIN' },
  });
  return toPublicUser(user);
}
