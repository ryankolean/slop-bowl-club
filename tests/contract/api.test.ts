// Contract C11 (docs/factory/contracts.md, "C11. HTTP API, Worker env and storage"). The route map
// below is typed against src/contracts/api.ts and checked against the C11 route table and the
// spec's API table, so a route added to either document fails here until the map covers it.
import { describe, expect, expectTypeOf, it } from "vitest";
import type { Allergen, Diet, Macros, ProteinFamily } from "../../src/contracts/domain.ts";
import { CAPS, PROTEIN_FAMILIES, type EventName } from "../../src/contracts/constants.ts";
import {
  DENY_KEYS,
  SECURITY_HEADERS,
  fallbackKey,
  imageKey,
  type ApiError,
  type ApiErrorCode,
  type EventsBody,
  type FeedItem,
  type FeedQuery,
  type FeedRes,
  type Health,
  type PublishBody,
  type PublishRes,
  type RateBody,
  type Stats,
} from "../../src/contracts/api.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import * as Codec from "../../src/lib/codec.ts";
import { contractIt } from "./helpers.ts";
import contracts from "../../docs/factory/contracts.md?raw";
import spec from "../../docs/superpowers/specs/2026-11-30-slop-bowl-club-design.md?raw";

const VER = "0a1b2c3d";

const API_ERROR_CODES = [
  "unauthorized",
  "bad_request",
  "invalid_code",
  "not_canonical",
  "stale_version",
  "turnstile_failed",
  "rate_limited",
  "quota_exceeded",
  "too_large",
  "bad_image",
  "exists",
  "forbidden",
  "not_found",
  "internal",
] as const satisfies readonly ApiErrorCode[];

// Request and response bodies per route. Images travel as raw JPEG bytes; `/s/` answers HTML.
interface RouteTypes {
  "HEAD /img/v:ver/:code.jpg": { req: null; res: null };
  "GET /img/v:ver/:code.jpg": { req: null; res: ArrayBuffer };
  "PUT /api/admin/img/:key": { req: ArrayBuffer; res: null };
  "PUT /api/img/v:ver/:code": { req: ArrayBuffer; res: null };
  "DELETE /api/img/v:ver/:code": { req: null; res: null };
  "POST /api/events": { req: EventsBody; res: null };
  "GET /api/health": { req: null; res: Health };
  "GET /api/stats": { req: null; res: Stats };
  "GET /s/:code": { req: null; res: string };
  "GET /bowls/:slug/og.jpg": { req: null; res: ArrayBuffer };
}
type RouteKey = keyof RouteTypes;

type RouteInfo = {
  // admin: X-Admin-Key; turnstile: Turnstile token header; public: neither.
  access: "public" | "admin" | "turnstile";
  // Every status the route answers with, success and failure.
  statuses: readonly number[];
  // Every ApiError code it can return.
  codes: readonly ApiErrorCode[];
};

const ROUTES: { readonly [K in RouteKey]: RouteInfo } = {
  "HEAD /img/v:ver/:code.jpg": { access: "public", statuses: [200, 404], codes: [] },
  "GET /img/v:ver/:code.jpg": { access: "public", statuses: [200, 404], codes: ["not_found"] },
  "PUT /api/admin/img/:key": {
    access: "admin",
    statuses: [201, 401, 403, 413],
    codes: ["unauthorized", "forbidden", "too_large"],
  },
  "PUT /api/img/v:ver/:code": {
    access: "turnstile",
    statuses: [201, 400, 403, 409, 413, 429, 507],
    codes: [
      "bad_image",
      "invalid_code",
      "not_canonical",
      "stale_version",
      "exists",
      "turnstile_failed",
      "forbidden",
      "too_large",
      "rate_limited",
      "quota_exceeded",
    ],
  },
  "DELETE /api/img/v:ver/:code": {
    access: "admin",
    statuses: [204, 401, 503],
    codes: ["unauthorized"],
  },
  "POST /api/events": {
    access: "public",
    statuses: [204, 400, 429],
    codes: ["bad_request", "rate_limited"],
  },
  "GET /api/health": { access: "public", statuses: [200, 503], codes: [] },
  "GET /api/stats": { access: "admin", statuses: [200, 401, 503], codes: ["unauthorized"] },
  "GET /s/:code": { access: "public", statuses: [200], codes: [] },
  "GET /bowls/:slug/og.jpg": { access: "public", statuses: [200], codes: [] },
};

function section(text: string, start: string, end: string): string {
  const from = text.indexOf(start);
  const to = text.indexOf(end, from + start.length);
  if (from < 0 || to < 0) throw new Error(`section not found: ${start}`);
  return text.slice(from, to);
}

// Markdown table rows after `heading` as raw cells (backticks kept).
function rows(text: string, heading: string): string[][] {
  const lines = section(text, heading, "\n## ").split("\n");
  const first = lines.findIndex((l) => l.startsWith("|"));
  const out: string[][] = [];
  for (const line of lines.slice(first)) {
    if (!line.startsWith("|")) break;
    out.push(
      line
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim()),
    );
  }
  return out.slice(2);
}

const spans = (cell: string): string[] => [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? "");

// The C11 table writes `/bowls/<slug>/...` and abbreviates the admin delete as `/api/img/...`.
const normalize = (path: string): string =>
  path.replace("<slug>", ":slug").replace(/^\/api\/img\/\.\.\.$/, "/api/img/v:ver/:code");

type TableRow = { routes: string[]; admin: boolean; statuses: number[]; codes: string[] };

const c11Rows: TableRow[] = rows(contracts, "## C11.").map(([route = "", ok = "", err = ""]) => ({
  routes: spans(route).flatMap((s) => {
    const m = /^(GET|HEAD|PUT|POST|DELETE) (\S+)$/.exec(s);
    return m ? [`${m[1] ?? ""} ${normalize(m[2] ?? "")}`] : [];
  }),
  admin: route.startsWith("admin"),
  // Status codes only: skips `max-age=300`, sizes like 100 KB and 1200x630.
  statuses: [...`${ok} ${err}`.matchAll(/(?<![\w=])[2-5]\d\d(?![\w%])/g)].map((m) => Number(m[0])),
  codes: spans(`${ok} ${err}`).filter((s) => (API_ERROR_CODES as readonly string[]).includes(s)),
}));

const specM1Routes: string[] = rows(spec, "## API (Worker)")
  .filter(([milestone]) => milestone === "M1")
  .map(([, method = "", path = ""]) => `${method} ${path.replaceAll("`", "")}`);

describe("C11 route map", () => {
  it("covers exactly the routes in the C11 table", () => {
    const fromTable = c11Rows.flatMap((r) => r.routes);
    expect(fromTable.length).toBeGreaterThanOrEqual(10);
    expect(new Set(fromTable)).toEqual(new Set(Object.keys(ROUTES)));
  });

  it("covers every M1 route in the spec's API table", () => {
    expect(specM1Routes.length).toBeGreaterThanOrEqual(8);
    for (const r of specM1Routes) expect(Object.keys(ROUTES)).toContain(r);
  });

  it("marks the admin rows of the table as admin routes", () => {
    for (const row of c11Rows) {
      for (const r of row.routes) {
        if (row.admin) expect(ROUTES[r as RouteKey].access, r).toBe("admin");
      }
    }
    expect(ROUTES["PUT /api/img/v:ver/:code"].access).toBe("turnstile");
  });

  it("answers with every status and error code the table names for a row", () => {
    for (const row of c11Rows) {
      const infos = row.routes.map((r) => ROUTES[r as RouteKey]);
      const statuses = new Set(infos.flatMap((i) => i.statuses));
      const codes = new Set<string>(infos.flatMap((i) => i.codes));
      for (const s of row.statuses) expect(statuses, `${row.routes.join(", ")}: ${s}`).toContain(s);
      for (const c of row.codes) expect(codes, `${row.routes.join(", ")}: ${c}`).toContain(c);
    }
  });

  it("returns ApiError codes only with failure statuses", () => {
    for (const [route, info] of Object.entries(ROUTES)) {
      if (info.codes.length > 0) {
        expect(
          info.statuses.some((s) => s >= 400),
          route,
        ).toBe(true);
      }
      for (const s of info.statuses) expect(s).toBeGreaterThanOrEqual(200);
    }
  });

  it("types each route's bodies with the C11 shapes", () => {
    expectTypeOf<RouteTypes["POST /api/events"]["req"]>().toEqualTypeOf<{ names: EventName[] }>();
    expectTypeOf<RouteTypes["GET /api/health"]["res"]>().toEqualTypeOf<Health>();
    expectTypeOf<RouteTypes["GET /api/stats"]["res"]>().toEqualTypeOf<Stats>();
    expect(Object.keys(ROUTES)).toHaveLength(10);
  });
});

describe("C11 response shapes", () => {
  it("lists every ApiErrorCode", () => {
    expectTypeOf<(typeof API_ERROR_CODES)[number]>().toEqualTypeOf<ApiErrorCode>();
    expect(new Set(API_ERROR_CODES).size).toBe(14);
  });

  it("shapes errors, health, events and stats as C11 declares", () => {
    const err: ApiError = { error: { code: "stale_version", message: "Art changed." } };
    expect(err.error.code).toBe("stale_version");
    expectTypeOf<Health>().toEqualTypeOf<{
      ok: boolean;
      storage: "ok" | "error";
      turnstile: "production" | "test";
      quota: "ok" | "near" | "full";
      artVersion: string;
      env: "production" | "preview" | "local";
    }>();
    expectTypeOf<EventsBody>().toEqualTypeOf<{ names: EventName[] }>();
    expectTypeOf<Stats>().toEqualTypeOf<{
      day: string;
      events: Record<EventName, number>;
      rowsWritten: number;
      images: { count: number; bytes: number };
      caps: typeof CAPS;
    }>();
  });

  it("declares the M2 bodies", () => {
    expectTypeOf<PublishBody>().toEqualTypeOf<{ code: string; turnstile: string }>();
    expectTypeOf<PublishRes>().toEqualTypeOf<{ id: string; existed: boolean }>();
    expectTypeOf<FeedQuery>().toEqualTypeOf<{
      sort: "top" | "new" | "protein";
      window: "week" | "all";
      family?: ProteinFamily;
      diet?: "vegan" | "vegetarian";
      freeOf?: Allergen[];
      cursor?: string;
    }>();
    expectTypeOf<FeedItem>().toEqualTypeOf<{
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
    }>();
    expectTypeOf<FeedRes>().toEqualTypeOf<{ items: FeedItem[]; cursor: string | null }>();
    expectTypeOf<RateBody>().toEqualTypeOf<{ stars: 1 | 2 | 3 | 4 | 5; turnstile: string }>();
    expect(true).toBe(true);
  });
});

describe("C11 storage keys", () => {
  it("builds image keys as v<ver>/<code>.jpg", () => {
    expect(imageKey(VER, "AbC-_9")).toBe("v0a1b2c3d/AbC-_9.jpg");
    expect(imageKey("1", "x")).toBe("v1/x.jpg");
  });

  it("builds fallback keys for every protein family and generic", () => {
    for (const family of PROTEIN_FAMILIES) {
      expect(fallbackKey(VER, family)).toBe(`v0a1b2c3d/fallback/${family}.jpg`);
    }
    expect(fallbackKey(VER, "generic")).toBe("v0a1b2c3d/fallback/generic.jpg");
  });

  it("never deny-lists a fallback key and returns a fresh set each call", () => {
    const deny = DENY_KEYS(VER);
    for (const family of [...PROTEIN_FAMILIES, "generic" as const]) {
      expect(deny.has(fallbackKey(VER, family))).toBe(false);
    }
    deny.add("v0a1b2c3d/mutated.jpg");
    expect(DENY_KEYS(VER).has("v0a1b2c3d/mutated.jpg")).toBe(false);
  });

  contractIt(Codec, "deny-lists exactly one image key per archetype", () => {
    const deny = DENY_KEYS(VER);
    expect(deny.size).toBe(ARCHETYPES.length);
    for (const a of ARCHETYPES) expect(deny.has(imageKey(VER, Codec.encode(a.bowl)))).toBe(true);
    expect([...DENY_KEYS("ffffffff")].every((k) => k.startsWith("vffffffff/"))).toBe(true);
  });
});

describe("C11 security headers", () => {
  const headersLine = spec.split("\n").find((l) => l.startsWith("- **Headers:**")) ?? "";

  it("carries the spec CSP verbatim", () => {
    const csp = spans(section(headersLine, "CSP:", "Also")).join("; ");
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(SECURITY_HEADERS["Content-Security-Policy"]).toBe(csp);
  });

  it("sets nosniff and the referrer policy, and nothing else", () => {
    expect(SECURITY_HEADERS).toEqual({
      "Content-Security-Policy": expect.any(String) as unknown,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    });
    expect(headersLine).toContain("`X-Content-Type-Options: nosniff`");
    expect(headersLine).toContain("`Referrer-Policy: strict-origin-when-cross-origin`");
  });
});
