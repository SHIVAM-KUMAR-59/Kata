import { vi } from 'vitest';

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>;

/** Replaces global fetch for the current test. test-setup restores it afterwards. */
export function mockFetch(handler: Handler) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
    handler(String(input), init ?? {}),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function toRequest(input: RequestInfo | URL, init?: RequestInit) {
  return {
    url: String(input),
    method: init?.method ?? 'GET',
    headers: (init?.headers ?? {}) as Record<string, string>,
    body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
  };
}

/** Details of the most recent fetch call. */
export function lastRequest(fetchMock: ReturnType<typeof mockFetch>) {
  const call = fetchMock.mock.calls.at(-1);
  if (!call) throw new Error('fetch was not called');
  return toRequest(...call);
}

/** Every fetch call whose URL matches `pattern`, in the order they were made. */
export function requestsTo(fetchMock: ReturnType<typeof mockFetch>, pattern: RegExp) {
  return fetchMock.mock.calls.map((call) => toRequest(...call)).filter((request) => pattern.test(request.url));
}
