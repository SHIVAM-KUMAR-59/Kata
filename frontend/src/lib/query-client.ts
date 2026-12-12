import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/client.js';

/**
 * Failed loads are retried once (never for 4xx, which a retry cannot fix).
 * Pass `false` to turn retries off, which tests do so failures show immediately.
 */
export function createQueryClient(retry = true): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: retry
          ? (failureCount, error) =>
              failureCount < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500)
          : false,
        retryDelay: 800,
        staleTime: 15_000,
        refetchOnWindowFocus: true,
      },
    },
  });
}
