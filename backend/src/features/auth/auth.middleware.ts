import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import type { Role } from '../../generated/prisma/enums.js';
import { HttpError } from '../../lib/http-error.js';
import { prisma } from '../../lib/prisma.js';

export interface AuthUser {
  id: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/**
 * Requires a valid `Authorization: Bearer <jwt>` header and sets `request.user`.
 * The token proves who is calling, but the account is loaded on every request, so a deleted
 * user is refused and a changed role takes effect immediately.
 */
export async function authenticate(request: Request, _response: Response, next: NextFunction): Promise<void> {
  const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
  if (scheme !== 'Bearer' || !token) {
    throw new HttpError(401, 'Authentication required');
  }

  let userId: string;
  try {
    // Pin the algorithm so tokens using "none" or a different algorithm are rejected.
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || typeof payload.sub !== 'string') {
      throw new Error('Unexpected token payload');
    }
    userId = payload.sub;
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } });
  if (!user) throw new HttpError(401, 'This account no longer exists');

  request.user = { id: user.id, role: user.role };
  next();
}

/** Must run after `authenticate`. Allows only admins. */
export function requireAdmin(request: Request, _response: Response, next: NextFunction): void {
  if (!request.user) {
    throw new HttpError(401, 'Authentication required');
  }
  if (request.user.role !== 'ADMIN') {
    throw new HttpError(403, 'Admin access required');
  }
  next();
}

/** For controllers behind `authenticate`: returns the signed-in user or throws 401. */
export function requireUser(request: Request): AuthUser {
  if (!request.user) throw new HttpError(401, 'Authentication required');
  return request.user;
}
