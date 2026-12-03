// Contract C11 (docs/factory/contracts.md, "C11. HTTP API, Worker env and storage"). Shared by the
// browser, the Worker and the scripts. The route table lives in contracts.md; the route map in
// tests/contract/api.test.ts pins it.
import type { Allergen, Diet, Macros, ProteinFamily } from "./domain.ts";
import type { CAPS, EventName } from "./constants.ts";
import { ARCHETYPES } from "../data/archetypes.ts";
import { encode } from "../lib/codec.ts";

export type ApiErrorCode =
  | "unauthorized"
  | "bad_request"
  | "invalid_code"
  | "not_canonical"
  | "stale_version"
  | "turnstile_failed"
  | "rate_limited"
  | "quota_exceeded"
  | "too_large"
  | "bad_image"
  | "exists"
  | "forbidden"
  | "not_found"
  | "internal";

// Every non-2xx JSON body.
export type ApiError = { error: { code: ApiErrorCode; message: string } };

export type Health = {
  ok: boolean;
  storage: "ok" | "error";
  turnstile: "production" | "test";
  quota: "ok" | "near" | "full";
  artVersion: string;
  env: "production" | "preview" | "local";
};

// 1 to 20 names; answered with 204.
export type EventsBody = { names: EventName[] };

export type Stats = {
  day: string;
  events: Record<EventName, number>;
  rowsWritten: number;
  images: { count: number; bytes: number };
  caps: typeof CAPS;
};

// M2: declared now, built later.
export type PublishBody = { code: string; turnstile: string };
export type PublishRes = { id: string; existed: boolean };
export type FeedQuery = {
  sort: "top" | "new" | "protein";
  window: "week" | "all";
  family?: ProteinFamily;
  diet?: "vegan" | "vegetarian";
  freeOf?: Allergen[];
  cursor?: string;
};
export type FeedItem = {
  id: string;
  code: string;
  name: string;
  family: ProteinFamily;
  diet: Diet;
  allergens: Allergen[];
  macros: Omit<Macros, "fiber">;
  avg: number;
  count: number;
  score: number;
};
export type FeedRes = { items: FeedItem[]; cursor: string | null };
export type RateBody = { stars: 1 | 2 | 3 | 4 | 5; turnstile: string };

export const imageKey = (ver: string, code: string): string => `v${ver}/${code}.jpg`;

export const fallbackKey = (ver: string, family: ProteinFamily | "generic"): string =>
  `v${ver}/fallback/${family}.jpg`;

// Archetype previews are rendered at build and seeded, so a client upload for one is refused (403).
export const DENY_KEYS = (ver: string): Set<string> =>
  new Set(ARCHETYPES.map((a) => imageKey(ver, encode(a.bowl))));

// Verbatim from the spec (Security and abuse, Headers). The Worker sets these on Worker-first
// routes and a build script writes them to public/_headers for static files.
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com",
    "frame-src https://challenges.cloudflare.com",
    "connect-src 'self' https://cloudflareinsights.com",
    "img-src 'self' blob: data:",
    "media-src 'self' blob:",
    "style-src 'self' 'unsafe-inline'",
    "frame-ancestors 'none'",
  ].join("; "),
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};
