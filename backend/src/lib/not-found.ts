import type { RequestHandler } from 'express';
import { HttpError } from './http-error.js';

/** Catch-all for unmatched routes. Mount it just before the error handler. */
export const notFound: RequestHandler = (_request, _response, next) => {
  next(new HttpError(404, 'Route not found'));
};
