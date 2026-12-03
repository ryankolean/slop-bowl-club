// Security headers and JSON helpers for every Worker response. Static assets get the same headers
// from public/_headers (tests/worker/headers.test.ts keeps the two equal).
import { SECURITY_HEADERS, type ApiError, type ApiErrorCode } from "../src/contracts/api.ts";

// Asset responses have immutable headers, so copy before setting. The spec values always win.
export function withSecurityHeaders(res: Response): Response {
  const out = new Response(res.body, res);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) out.headers.set(name, value);
  return out;
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

export function apiError(
  status: number,
  code: ApiErrorCode,
  message: string,
  headers: Record<string, string> = {},
): Response {
  const body: ApiError = { error: { code, message } };
  return json(body, status, headers);
}

// Registered routes whose handler a later task writes (M2 stubs, T33, T34).
export const notBuilt = (): Response => apiError(501, "internal", "Not built yet.");
