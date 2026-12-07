// T48: publish, read and admin-delete a bowl (spec, Community (M2) Publish, API table, Security and
// abuse). Expected derived values come from the independent golden file, not from src/lib.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiError, FeedItem, PublishRes } from "../../src/contracts/api.ts";
import type { Ingredient } from "../../src/contracts/domain.ts";
import { ingredientById } from "../../src/data/index.ts";
import { decode } from "../../src/lib/codec.ts";
import type { Env } from "../../worker/env.ts";
import { voterHash } from "../../worker/m2/bowls.ts";
import golden from "../contract/golden-archetypes.json";
import { ADMIN, baseEnv, call, migrate, testEnv } from "./helpers.ts";
import { customBowl, customCode, mockSiteverify, writeUnsorted } from "./img-fixtures.ts";

const PASS = { success: true, hostname: "example.com", action: "test", cdata: "" };
const allow: RateLimit = { limit: () => Promise.resolve({ success: true }) };
const deny: RateLimit = { limit: () => Promise.resolve({ success: false }) };
// The real burst binding counts across tests, so tests pass their own.
const env = (overrides: Partial<Env> = {}): Env => testEnv({ RATE_LIMITER: allow, ...overrides });

const ARCH = (() => {
  const a = golden.archetypes[0];
  if (!a) throw new Error("golden file has no archetypes");
  return a;
})();
const ANON = "6f1c2a4e-8b3d-4f5a-9c7e-1d2b3c4d5e6f";

type BowlRow = {
  id: string;
  code: string;
  name: string;
  protein_family: string;
  diet: string;
  allergens: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  rating_sum: number;
  rating_count: number;
  score: number;
  created_at: number;
};

function publish(
  body: unknown,
  opts: { ip?: string; headers?: Record<string, string>; raw?: string } = {},
): Request {
  return new Request("http://localhost/api/bowls", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "cf-connecting-ip": opts.ip ?? "203.0.113.9",
      "x-anon-id": ANON,
      ...opts.headers,
    },
    body: opts.raw ?? JSON.stringify(body),
  });
}

const errorCode = async (res: Response): Promise<string> => (await res.json<ApiError>()).error.code;

async function rows(): Promise<BowlRow[]> {
  const { results } = await baseEnv.DB.prepare("SELECT * FROM bowls ORDER BY id").all<BowlRow>();
  return results;
}

async function count(sql: string): Promise<number> {
  return (await baseEnv.DB.prepare(sql).first<{ n: number }>())?.n ?? 0;
}

beforeEach(async () => {
  await migrate();
  await baseEnv.DB.batch([
    baseEnv.DB.prepare("DELETE FROM ratings"),
    baseEnv.DB.prepare("DELETE FROM rating_daily"),
    baseEnv.DB.prepare("DELETE FROM bowls"),
    baseEnv.DB.prepare("DELETE FROM events"),
  ]);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /api/bowls", () => {
  it("publishes a bowl with every field derived on the server", async () => {
    mockSiteverify(PASS);
    const before = Math.floor(Date.now() / 1000);
    const res = await call(publish({ code: ARCH.code, turnstile: "tok" }), undefined, env());
    expect(res.status).toBe(201);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const out = await res.json<PublishRes>();
    expect(out.existed).toBe(false);
    expect(out.id).toMatch(/^[A-Za-z0-9_-]{11}$/);
    const [row] = await rows();
    expect(row).toEqual({
      id: out.id,
      code: ARCH.code,
      name: ARCH.name,
      protein_family: ARCH.family,
      diet: ARCH.diet,
      allergens: ARCH.mask,
      kcal: ARCH.macros.kcal,
      protein_g: ARCH.macros.protein,
      carbs_g: ARCH.macros.carbs,
      fat_g: ARCH.macros.fat,
      rating_sum: 0,
      rating_count: 0,
      score: 3.5,
      created_at: expect.any(Number) as number,
    });
    expect(row?.created_at).toBeGreaterThanOrEqual(before);
  });

  it("returns the existing post when the same canonical code is published again", async () => {
    const { spy } = mockSiteverify(PASS);
    const first = await (
      await call(publish({ code: customCode, turnstile: "tok" }), undefined, env())
    ).json<PublishRes>();
    const writes = await count("SELECT rows_written AS n FROM quota");
    const limits = await count("SELECT SUM(count) AS n FROM limits");
    const res = await call(
      publish({ code: customCode, turnstile: "tok" }),
      undefined,
      env({ RATE_LIMITER: deny }),
    );
    expect(res.status).toBe(200);
    expect(await res.json<PublishRes>()).toEqual({ id: first.id, existed: true });
    expect(await rows()).toHaveLength(1);
    // No new rows, no hourly allowance spent and no second siteverify.
    expect(await count("SELECT rows_written AS n FROM quota")).toBe(writes);
    expect(await count("SELECT SUM(count) AS n FROM limits")).toBe(limits);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("stores one post when two publishes of one code race", async () => {
    mockSiteverify(PASS);
    const [a, b] = await Promise.all([
      call(publish({ code: customCode, turnstile: "a" }), undefined, env()),
      call(publish({ code: customCode, turnstile: "b" }), undefined, env()),
    ]);
    const outs = [await a.json<PublishRes>(), await b.json<PublishRes>()];
    expect(outs[0]?.id).toBe(outs[1]?.id);
    expect(await rows()).toHaveLength(1);
    expect(await count("SELECT count AS n FROM events WHERE name = 'publish'")).toBe(1);
  });

  it("ignores derived fields the client sends", async () => {
    mockSiteverify(PASS);
    const res = await call(
      publish({
        code: ARCH.code,
        turnstile: "tok",
        id: "chosen-id00",
        name: "Pwned Bowl",
        kcal: 1,
        macros: { kcal: 1, protein: 999, carbs: 0, fat: 0 },
        protein_g: 999,
        diet: "vegan",
        family: "beef",
        protein_family: "beef",
        allergens: 0,
        score: 5,
        rating_sum: 500,
        rating_count: 100,
        created_at: 1,
      }),
      undefined,
      env(),
    );
    expect(res.status).toBe(201);
    const { id } = await res.json<PublishRes>();
    expect(id).not.toBe("chosen-id00");
    const [row] = await rows();
    expect(row).toMatchObject({
      name: ARCH.name,
      kcal: ARCH.macros.kcal,
      protein_g: ARCH.macros.protein,
      diet: ARCH.diet,
      protein_family: ARCH.family,
      allergens: ARCH.mask,
      score: 3.5,
      rating_sum: 0,
      rating_count: 0,
    });
    expect(row?.created_at).toBeGreaterThan(1);
  });

  it("rejects a body that is not { code, turnstile } with 400 bad_request", async () => {
    const { spy } = mockSiteverify(PASS);
    const bodies: string[] = [
      "not json",
      "null",
      "[]",
      JSON.stringify({ code: customCode }),
      JSON.stringify({ turnstile: "tok" }),
      JSON.stringify({ code: 7, turnstile: "tok" }),
      JSON.stringify({ code: customCode, turnstile: ["tok"] }),
      JSON.stringify({ code: customCode, turnstile: "tok", pad: "x".repeat(5000) }),
    ];
    for (const raw of bodies) {
      const res = await call(publish(null, { raw }), undefined, env());
      expect(res.status, raw.slice(0, 40)).toBe(400);
      expect(await errorCode(res)).toBe("bad_request");
    }
    expect(spy).not.toHaveBeenCalled();
    expect(await rows()).toHaveLength(0);
  });

  it("rejects a code that does not decode with 400 invalid_code", async () => {
    for (const code of ["!!!", "AAAA", `${customCode}A`, ""]) {
      const res = await call(publish({ code, turnstile: "tok" }), undefined, env());
      expect(res.status, code).toBe(400);
      expect(await errorCode(res)).toBe("invalid_code");
    }
  });

  it("rejects a code with a retired item with 400 invalid_code, though it still decodes", async () => {
    const item = ingredientById(customBowl.veg[0]?.id ?? "") as Ingredient;
    item.retired = true;
    try {
      expect(decode(customCode).ok).toBe(true);
      const res = await call(publish({ code: customCode, turnstile: "tok" }), undefined, env());
      expect(res.status).toBe(400);
      expect(await errorCode(res)).toBe("invalid_code");
    } finally {
      delete item.retired;
    }
  });

  it("rejects a decodable code that is not canonical with 400 not_canonical", async () => {
    const bowl = { ...customBowl, sauces: customBowl.sauces.map((s) => [...s].reverse()) };
    const unsorted = writeUnsorted(bowl);
    expect(unsorted).not.toBe(customCode);
    expect(decode(unsorted).ok).toBe(true);
    const res = await call(publish({ code: unsorted, turnstile: "tok" }), undefined, env());
    expect(res.status).toBe(400);
    expect(await errorCode(res)).toBe("not_canonical");
  });

  it("answers 429 rate_limited when the per-minute burst binding refuses", async () => {
    const { spy } = mockSiteverify(PASS);
    const res = await call(
      publish({ code: customCode, turnstile: "tok" }),
      undefined,
      env({ RATE_LIMITER: deny }),
    );
    expect(res.status).toBe(429);
    expect(await errorCode(res)).toBe("rate_limited");
    expect(spy).not.toHaveBeenCalled();
  });

  it("answers 429 rate_limited after 10 publishes in an hour from one client", async () => {
    mockSiteverify(PASS);
    const codes = golden.archetypes.map((a) => a.code);
    for (const code of codes.slice(0, 10)) {
      const res = await call(publish({ code, turnstile: "tok" }), undefined, env());
      expect(res.status, code).toBe(201);
    }
    const res = await call(publish({ code: customCode, turnstile: "tok" }), undefined, env());
    expect(res.status).toBe(429);
    expect(await errorCode(res)).toBe("rate_limited");
    // Another client still gets through.
    const other = await call(
      publish({ code: customCode, turnstile: "tok" }, { ip: "198.51.100.4" }),
      undefined,
      env(),
    );
    expect(other.status).toBe(201);
  });

  it("answers 403 turnstile_failed when siteverify says no, and stores nothing", async () => {
    mockSiteverify({ success: false });
    const res = await call(publish({ code: customCode, turnstile: "tok" }), undefined, env());
    expect(res.status).toBe(403);
    expect(await errorCode(res)).toBe("turnstile_failed");
    expect(await rows()).toHaveLength(0);
  });

  it("checks the token for the publish action with the code as cdata in production", async () => {
    const prod = env({
      ENVIRONMENT: "production",
      TURNSTILE_SECRET: "0x4AAAAAAAnotATestSecretAtAll000000",
      TURNSTILE_HOSTS: "slopbowl.club",
    });
    const ok = { success: true, hostname: "slopbowl.club", action: "publish", cdata: customCode };
    mockSiteverify({ ...ok, action: "img" });
    expect(
      (await call(publish({ code: customCode, turnstile: "tok" }), undefined, prod)).status,
    ).toBe(403);
    vi.restoreAllMocks();
    mockSiteverify({ ...ok, cdata: ARCH.code });
    expect(
      (await call(publish({ code: customCode, turnstile: "tok" }), undefined, prod)).status,
    ).toBe(403);
    vi.restoreAllMocks();
    const { calls } = mockSiteverify(ok);
    expect(
      (await call(publish({ code: customCode, turnstile: "tok" }), undefined, prod)).status,
    ).toBe(201);
    expect(calls[0]?.form.get("response")).toBe("tok");
  });

  it("counts a publish event and its rows in today's quota", async () => {
    mockSiteverify(PASS);
    await call(publish({ code: customCode, turnstile: "tok" }), undefined, env());
    const day = new Date().toISOString().slice(0, 10);
    const ev = await baseEnv.DB.prepare(
      "SELECT count FROM events WHERE day = ?1 AND name = 'publish'",
    )
      .bind(day)
      .first<{ count: number }>();
    expect(ev?.count).toBe(1);
    const q = await baseEnv.DB.prepare("SELECT rows_written FROM quota WHERE day = ?1")
      .bind(day)
      .first<{ rows_written: number }>();
    expect(q?.rows_written).toBe(4);
  });

  it("still publishes past the day's soft write cap", async () => {
    mockSiteverify(PASS);
    const day = new Date().toISOString().slice(0, 10);
    await baseEnv.DB.prepare("INSERT INTO quota (day, rows_written) VALUES (?1, 90000)")
      .bind(day)
      .run();
    const res = await call(publish({ code: customCode, turnstile: "tok" }), undefined, env());
    expect(res.status).toBe(201);
  });
});

describe("GET /api/bowls/:id", () => {
  async function seed(): Promise<string> {
    mockSiteverify(PASS);
    const res = await call(publish({ code: ARCH.code, turnstile: "tok" }), undefined, env());
    vi.restoreAllMocks();
    return (await res.json<PublishRes>()).id;
  }

  it("answers the bowl with its rating stats and no rating for a new caller", async () => {
    const id = await seed();
    await baseEnv.DB.prepare(
      "UPDATE bowls SET rating_sum = 9, rating_count = 2, score = 3.71 WHERE id = ?1",
    )
      .bind(id)
      .run();
    const res = await call(`http://localhost/api/bowls/${id}`, undefined, env());
    expect(res.status).toBe(200);
    const out = await res.json<FeedItem & { mine: number | null }>();
    expect(out).toEqual({
      id,
      code: ARCH.code,
      name: ARCH.name,
      family: ARCH.family,
      diet: ARCH.diet,
      allergens: ARCH.allergens,
      macros: {
        kcal: ARCH.macros.kcal,
        protein: ARCH.macros.protein,
        carbs: ARCH.macros.carbs,
        fat: ARCH.macros.fat,
      },
      avg: 4.5,
      count: 2,
      score: 3.71,
      mine: null,
    });
  });

  it("includes the caller's stars when X-Anon-Id is sent", async () => {
    const id = await seed();
    const hash = await voterHash(env(), ANON);
    expect(hash).not.toContain(ANON);
    await baseEnv.DB.prepare(
      "INSERT INTO ratings (bowl_id, voter_hash, stars, created_at, updated_at) VALUES (?1, ?2, 4, 1, 1)",
    )
      .bind(id, hash)
      .run();
    const mine = await call(
      `http://localhost/api/bowls/${id}`,
      { headers: { "x-anon-id": ANON } },
      env(),
    );
    expect((await mine.json<{ mine: number | null }>()).mine).toBe(4);
    const other = await call(
      `http://localhost/api/bowls/${id}`,
      { headers: { "x-anon-id": "0b1c2a4e-8b3d-4f5a-9c7e-1d2b3c4d5e6f" } },
      env(),
    );
    expect((await other.json<{ mine: number | null }>()).mine).toBeNull();
  });

  it("answers 404 not_found for an unknown or malformed id", async () => {
    for (const id of ["AAAAAAAAAAA", "x", "%3Cscript%3E"]) {
      const res = await call(`http://localhost/api/bowls/${id}`, undefined, env());
      expect(res.status, id).toBe(404);
      expect(await errorCode(res)).toBe("not_found");
    }
  });
});

describe("DELETE /api/bowls/:id (admin)", () => {
  async function seedRated(): Promise<string> {
    mockSiteverify(PASS);
    const res = await call(publish({ code: ARCH.code, turnstile: "tok" }), undefined, env());
    vi.restoreAllMocks();
    const { id } = await res.json<PublishRes>();
    await baseEnv.DB.batch([
      baseEnv.DB.prepare(
        "INSERT INTO ratings (bowl_id, voter_hash, stars, created_at, updated_at) VALUES (?1, 'v', 5, 1, 1)",
      ).bind(id),
      baseEnv.DB.prepare(
        "INSERT INTO rating_daily (bowl_id, day, sum, count) VALUES (?1, '2026-12-07', 5, 1)",
      ).bind(id),
    ]);
    return id;
  }

  const del = (id: string, key?: string) =>
    new Request(`http://localhost/api/bowls/${id}`, {
      method: "DELETE",
      headers: key === undefined ? {} : { "x-admin-key": key },
    });

  it("fails closed with 503 when the admin secret is unset", async () => {
    const id = await seedRated();
    const res = await call(del(id, ADMIN), undefined, env({ ADMIN_KEY: "" }));
    expect(res.status).toBe(503);
    expect(await rows()).toHaveLength(1);
  });

  it("answers 401 unauthorized without the right key", async () => {
    const id = await seedRated();
    for (const key of [undefined, "wrong"]) {
      const res = await call(del(id, key), undefined, env());
      expect(res.status).toBe(401);
      expect(await errorCode(res)).toBe("unauthorized");
    }
    expect(await rows()).toHaveLength(1);
  });

  it("deletes the bowl, its ratings and its rating_daily rows", async () => {
    const id = await seedRated();
    const res = await call(del(id, ADMIN), undefined, env());
    expect(res.status).toBe(204);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await rows()).toHaveLength(0);
    expect(await count("SELECT COUNT(*) AS n FROM ratings")).toBe(0);
    expect(await count("SELECT COUNT(*) AS n FROM rating_daily")).toBe(0);
  });

  it("answers 404 not_found for a bowl that does not exist", async () => {
    const res = await call(del("AAAAAAAAAAA", ADMIN), undefined, env());
    expect(res.status).toBe(404);
    expect(await errorCode(res)).toBe("not_found");
  });
});
