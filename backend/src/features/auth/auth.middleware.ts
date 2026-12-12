import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import type { Role } from '../../generated/prisma/enums.js';
import { HttpError } from '../../lib/http-error.js';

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

function isRole(value: unknown): value is Role {
  return value === 'USER' || value === 'ADMIN';
}

/** Requires a valid `Authorization: Bearer <jwt>` header and sets `request.user`. */
export function authenticate(request: Request, _response: Response, next: NextFunction): void {
  const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
  if (scheme !== 'Bearer' || !token) {
    throw new HttpError(401, 'Authentication required');
  }

  try {
    // Pin the algorithm so tokens using "none" or a different algorithm are rejected.
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || typeof payload.sub !== 'string' || !isRole(payload['role'])) {
      throw new Error('Unexpected token payload');
    }
    request.user = { id: payload.sub, role: payload['role'] };
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }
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
