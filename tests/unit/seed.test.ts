// @vitest-environment node
// T37: `npm run seed` in the deploy job (C11 admin PUT /api/admin/img/:key). Fetch is mocked: the
// seed only ever talks to production from the deploy job.
import { describe, expect, it, vi } from "vitest";
import { seed } from "../../scripts/render/seed.mjs";

const ORIGIN = "https://sbc.example";
const KEY = "test-admin-key";
const VER = "abc12345";
const IMAGES = [
  { key: `v${VER}/AAAA.jpg`, body: new Uint8Array([1, 2, 3]) },
  { key: `v${VER}/fallback/generic.jpg`, body: new Uint8Array([4, 5]) },
];

type Call = { url: string; method: string; headers: Headers; body: unknown };

function mockFetch(respond: (c: Call, n: number) => Response | Error) {
  const calls: Call[] = [];
  const fn = vi.fn((input: string | URL | Request, init?: RequestInit) => {
    const call = {
      url: input instanceof Request ? input.url : input.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    const r = respond(call, calls.length);
    return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

const health = (artVersion: string) => Response.json({ ok: true, artVersion });
const base = {
  origin: ORIGIN,
  adminKey: KEY,
  artVersion: VER,
  images: IMAGES,
  wait: () => Promise.resolve(),
  log: () => undefined,
};

describe("seed", () => {
  it("puts every image to the admin route with the admin key, once the deploy serves this art version", async () => {
    const { fn, calls } = mockFetch((c) =>
      c.method === "GET" ? health(VER) : new Response(null, { status: 201 }),
    );
    await expect(seed({ ...base, fetch: fn })).resolves.toBe(2);
    const puts = calls.filter((c) => c.method === "PUT");
    expect(puts.map((c) => c.url)).toEqual([
      `${ORIGIN}/api/admin/img/v${VER}/AAAA.jpg`,
      `${ORIGIN}/api/admin/img/v${VER}/fallback/generic.jpg`,
    ]);
    for (const p of puts) {
      expect(p.headers.get("x-admin-key")).toBe(KEY);
      expect(p.headers.get("content-type")).toBe("image/jpeg");
    }
    expect(puts[0]?.body).toBe(IMAGES[0]?.body);
  });

  it("waits until /api/health reports the local art version before seeding", async () => {
    const { fn, calls } = mockFetch((c, n) => {
      if (c.method === "PUT") return new Response(null, { status: 201 });
      return n < 3 ? health("old00000") : health(VER);
    });
    await seed({ ...base, fetch: fn });
    expect(calls.slice(0, 3).map((c) => c.url)).toEqual(Array(3).fill(`${ORIGIN}/api/health`));
    expect(calls.filter((c) => c.method === "PUT")).toHaveLength(2);
  });

  it("fails without seeding when the deploy never serves this art version", async () => {
    const { fn, calls } = mockFetch(() => health("old00000"));
    await expect(seed({ ...base, fetch: fn, healthTries: 3 })).rejects.toThrow(/art version/i);
    expect(calls.filter((c) => c.method === "PUT")).toHaveLength(0);
  });

  it("retries a 5xx or a network error, then succeeds", async () => {
    let puts = 0;
    const { fn } = mockFetch((c) => {
      if (c.method === "GET") return health(VER);
      puts++;
      if (puts === 1) return new Error("socket hang up");
      if (puts === 2) return new Response(null, { status: 503 });
      return new Response(null, { status: 201 });
    });
    await expect(seed({ ...base, fetch: fn })).resolves.toBe(2);
    expect(puts).toBe(4);
  });

  it("fails fast on a 4xx other than 403, naming the key but never the admin key", async () => {
    const { fn, calls } = mockFetch((c) =>
      c.method === "GET"
        ? health(VER)
        : Response.json({ error: { code: "unauthorized", message: "no" } }, { status: 401 }),
    );
    const err = await seed({ ...base, fetch: fn }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect(String(err)).toContain("401");
    expect(String(err)).toContain(IMAGES[0]?.key);
    expect(String(err)).not.toContain(KEY);
    expect(calls.filter((c) => c.method === "PUT")).toHaveLength(1);
  });

  it("retries a 403 while an old Worker version still answers during rollout, then succeeds", async () => {
    let puts = 0;
    const waits: number[] = [];
    const { fn } = mockFetch((c) => {
      if (c.method === "GET") return health(VER);
      puts++;
      return puts <= 5
        ? Response.json({ error: { code: "forbidden", message: "no" } }, { status: 403 })
        : new Response(null, { status: 201 });
    });
    const wait = (ms: number) => {
      waits.push(ms);
      return Promise.resolve();
    };
    await expect(seed({ ...base, fetch: fn, wait })).resolves.toBe(2);
    expect(puts).toBe(7);
    expect(waits).toEqual(Array(5).fill(5000));
  });

  it("fails on a 403 that outlasts the rollout window, never naming the admin key", async () => {
    const { fn, calls } = mockFetch((c) =>
      c.method === "GET"
        ? health(VER)
        : Response.json({ error: { code: "forbidden", message: "no" } }, { status: 403 }),
    );
    const err = await seed({ ...base, fetch: fn, rolloutTries: 3 }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect(String(err)).toContain("403");
    expect(String(err)).toContain(IMAGES[0]?.key);
    expect(String(err)).not.toContain(KEY);
    expect(calls.filter((c) => c.method === "PUT")).toHaveLength(3);
  });

  it("refuses to run without an origin or an admin key", async () => {
    const { fn, calls } = mockFetch(() => health(VER));
    await expect(seed({ ...base, adminKey: "", fetch: fn })).rejects.toThrow(/SBC_ADMIN_KEY/);
    await expect(seed({ ...base, origin: "", fetch: fn })).rejects.toThrow(/SITE_ORIGIN/);
    expect(calls).toHaveLength(0);
  });
});
