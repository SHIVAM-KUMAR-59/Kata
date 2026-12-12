import type { ErrorRequestHandler } from 'express';
import { HttpError } from './http-error.js';

interface BodyParserError {
  type: string;
  status: number;
}

/** Errors raised by `express.json()`: malformed JSON, oversized bodies, unsupported encodings. */
function asBodyParserError(error: unknown): BodyParserError | null {
  if (typeof error !== 'object' || error === null) return null;
  const { type, status } = error as { type?: unknown; status?: unknown };
  const isClientError = typeof status === 'number' && status >= 400 && status < 500;
  return typeof type === 'string' && isClientError ? { type, status } : null;
}

const BODY_PARSER_MESSAGES: Record<string, string> = {
  'entity.parse.failed': 'Malformed JSON body',
  'entity.too.large': 'Request body is too large',
};

export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  if (error instanceof HttpError) {
    response.status(error.statusCode).json({ error: { message: error.message } });
    return;
  }

  const bodyError = asBodyParserError(error);
  if (bodyError) {
    const message = BODY_PARSER_MESSAGES[bodyError.type] ?? 'Invalid request body';
    response.status(bodyError.status).json({ error: { message } });
    return;
  }

  console.error(error);
  response.status(500).json({ error: { message: 'Internal server error' } });
};
