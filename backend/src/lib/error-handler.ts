import type { ErrorRequestHandler } from 'express';
import { HttpError } from './http-error.js';

function isMalformedJson(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'type' in error && error.type === 'entity.parse.failed';
}

export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  if (error instanceof HttpError) {
    response.status(error.statusCode).json({ error: { message: error.message } });
    return;
  }

  if (isMalformedJson(error)) {
    response.status(400).json({ error: { message: 'Malformed JSON body' } });
    return;
  }

  console.error(error);
  response.status(500).json({ error: { message: 'Internal server error' } });
};
