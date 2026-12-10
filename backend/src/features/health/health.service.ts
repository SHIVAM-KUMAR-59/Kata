import type { HealthResponse } from './health.validation.js';

export function getHealth(): HealthResponse {
  return { status: 'ok' };
}
