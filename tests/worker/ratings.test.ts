// T49: rate a published bowl (spec, Community (M2) Rate, Identity and abuse, Ranking, D1 schema
// sketch, Security and abuse). One D1 batch per rating; re-rating replaces the earlier vote.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiError } from "../../src/contracts/api.ts";
import { bayesScore } from "../../src/lib/score.ts";
import type { Env } from "../../worker/env.ts";
import { voterHash } from "../../worker/m2/bowls.ts";
import type { RateRes } from "../../worker/m2/ratings.ts";
import { baseEnv, call, migrate, testEnv } from "./helpers.ts";
import { mockSiteverify } from "./img-fixtures.ts";

const PASS = { success: true, hostname: "example.com", action: "test", cdata: "" };
const allow: RateLimit = { limit: () => Promise.resolve({ success: true }) };
const deny: RateLimit = { limit: () => Promise.resolve({ success: false }) };
// The real burst binding counts across tests, so tests pass their own.
const env = (overrides: Partial<Env> = {}): Env => testEnv({ RATE_LIMITER: allow, ...overrides });

const BOWL = "AbCdEfGhIjK";
const OTHER = "ZyXwVuTsRqP";
const ANON = "6f1c2a4e-8b3d-4f5a-9c7e-1d2b3c4d5e6f";
const anon = (n: number): string => `6f1c2a4e-8b3d-4f5a-9c7e-${n.toString(16).padStart(12, "0")}`;

type Stats = { rating_sum: number; rating_count: number; score: number };
type Daily = { day: string; sum: number; count: number };

function rate(
  id: string,
  body: unknown,
  opts: { ip?: string; anon?: string | null; raw?: string } = {},
): Request {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "cf-connecting-ip": opts.ip ?? "203.0.113.9",
  };
  if (opts.anon !== null) headers["x-anon-id"] = opts.anon ?? ANON;
  return new Request(`http://localhost/api/bowls/${id}/rating`, {
    method: "POST",
    headers,
    body: opts.raw ?? JSON.stringify(body),
  });
}

const errorCode = async (res: Response): Promise<string> => (await res.json<ApiError>()).error.code;

async function stats(id = BOWL): Promise<Stats | null> {
  return baseEnv.DB.prepare("SELECT rating_sum, rating_count, score FROM bowls WHERE id = ?1")
    .bind(id)
    .first<Stats>();
}

async function daily(id = BOWL): Promise<Daily[]> {
  const { results } = await baseEnv.DB.prepare(
    "SELECT day, sum, count FROM rating_daily WHERE bowl_id = ?1 ORDER BY day",
  )
    .bind(id)
    .all<Daily>();
  return results;
}

async function count(sql: string): Promise<number> {
  return (await baseEnv.DB.prepare(sql).first<{ n: number }>())?.n ?? 0;
}

const today = (): string => new Date().toISOString().slice(0, 10);

async function seedBowl(id: string, code: string): Promise<void> {
  await baseEnv.DB.prepare(
    `INSERT INTO bowls (id, code, name, protein_family, diet, allergens, kcal, protein_g, carbs_g,
       fat_g, created_at) VALUES (?1, ?2, 'Test Bowl', 'soy', 'vegan', 0, 500, 30, 50, 15, 1)`,
  )
    .bind(id, code)
    .run();
}

beforeEach(async () => {
  await migrate();
  await baseEnv.DB.batch([
    baseEnv.DB.prepare("DELETE FROM ratings"),
    baseEnv.DB.prepare("DELETE FROM rating_daily"),
    baseEnv.DB.prepare("DELETE FROM bowls"),
    baseEnv.DB.prepare("DELETE FROM events"),
    baseEnv.DB.prepare("DELETE FROM limits"),
    baseEnv.DB.prepare("DELETE FROM quota"),
  ]);
  await seedBowl(BOWL, "code-a");
  await seedBowl(OTHER, "code-b");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /api/bowls/:id/rating", () => {
  it("records a first rating and answers the bowl's new stats", async () => {
    mockSiteverify(PASS);
    const res = await call(rate(BOWL, { stars: 4, turnstile: "tok" }), undefined, env());
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const out = await res.json<RateRes>();
    expect(out).toEqual({ id: BOWL, avg: 4, count: 1, score: bayesScore(4, 1), mine: 4 });
    expect(await stats()).toEqual({ rating_sum: 4, rating_count: 1, score: bayesScore(4, 1) });
    expect(await daily()).toEqual([{ day: today(), sum: 4, count: 1 }]);
    const hash = await voterHash(env(), ANON);
    const row = await baseEnv.DB.prepare(
      "SELECT voter_hash, stars, created_at, updated_at FROM ratings WHERE bowl_id = ?1",
    )
      .bind(BOWL)
      .first<{ voter_hash: string; stars: number; created_at: number; updated_at: number }>();
    expect(row?.voter_hash).toBe(hash);
    expect(row?.voter_hash).not.toContain(ANON);
    expect(row?.stars).toBe(4);
    expect(row?.updated_at).toBe(row?.created_at);
    // The other bowl is untouched.
    expect(await stats(OTHER)).toEqual({ rating_sum: 0, rating_count: 0, score: 3.5 });
  });

  it("replaces an earlier vote on re-rate, applying only the difference", async () => {
    mockSiteverify(PASS);
    await call(rate(BOWL, { stars: 2, turnstile: "tok" }), undefined, env());
    const res = await call(rate(BOWL, { stars: 5, turnstile: "tok" }), undefined, env());
    expect(res.status).toBe(200);
    expect(await res.json<RateRes>()).toEqual({
      id: BOWL,
      avg: 5,
      count: 1,
      score: bayesScore(5, 1),
      mine: 5,
    });
    expect(await stats()).toEqual({ rating_sum: 5, rating_count: 1, score: bayesScore(5, 1) });
    // Today's row gets new minus old stars with the count unchanged: 2 then +3.
    expect(await daily()).toEqual([{ day: today(), sum: 5, count: 1 }]);
    expect(await count("SELECT COUNT(*) AS n FROM ratings")).toBe(1);

    // Re-rating with the same stars changes nothing.
    await call(rate(BOWL, { stars: 5, turnstile: "tok" }), undefined, env());
    expect(await stats()).toEqual({ rating_sum: 5, rating_count: 1, score: bayesScore(5, 1) });
    expect(await daily()).toEqual([{ day: today(), sum: 5, count: 1 }]);
  });

  it("adds a re-rate's difference to today's row when the first vote was on an earlier day", async () => {
    mockSiteverify(PASS);
    await call(rate(BOWL, { stars: 4, turnstile: "tok" }), undefined, env());
    // Move the first vote to an earlier day, as if it were cast last week.
    await baseEnv.DB.prepare("UPDATE rating_daily SET day = '2026-01-01' WHERE bowl_id = ?1")
      .bind(BOWL)
      .run();
    await call(rate(BOWL, { stars: 1, turnstile: "tok" }), undefined, env());
    expect(await daily()).toEqual([
      { day: "2026-01-01", sum: 4, count: 1 },
      { day: today(), sum: -3, count: 0 },
    ]);
    expect(await stats()).toEqual({ rating_sum: 1, rating_count: 1, score: bayesScore(1, 1) });
  });

  it("keeps the stored score equal to bayesScore as many voters rate and re-rate", async () => {
    mockSiteverify(PASS);
    const votes: Record<string, number> = {};
    const plan: Array<[number, number]> = [
      [1, 5],
      [2, 4],
      [3, 3],
      [1, 2],
      [4, 5],
      [2, 1],
      [5, 4],
    ];
    for (const [voter, stars] of plan) {
      const res = await call(
        rate(BOWL, { stars, turnstile: "tok" }, { anon: anon(voter) }),
        undefined,
        env(),
      );
      expect(res.status).toBe(200);
      votes[voter] = stars;
      const sum = Object.values(votes).reduce((a, b) => a + b, 0);
      const n = Object.keys(votes).length;
      expect(await stats()).toEqual({
        rating_sum: sum,
        rating_count: n,
        score: bayesScore(sum, n),
      });
      const out = await res.json<RateRes>();
      expect(out.score).toBeCloseTo(bayesScore(sum, n), 12);
      expect(out.avg).toBeCloseTo(sum / n, 12);
      expect(out.mine).toBe(stars);
    }
    // 5 voters, final votes 2 + 1 + 3 + 5 + 4 = 15.
    expect(await stats()).toEqual({ rating_sum: 15, rating_count: 5, score: bayesScore(15, 5) });
    expect(await daily()).toEqual([{ day: today(), sum: 15, count: 5 }]);
  });

  it("writes a rating in exactly one D1 batch, besides the hourly limits check", async () => {
    mockSiteverify(PASS);
    const db = baseEnv.DB;
    const prepared: string[] = [];
    let batches = 0;
    let batched = 0;
    const counting = {
      prepare: (sql: string) => {
        prepared.push(sql);
        return db.prepare(sql);
      },
      batch: (stmts: D1PreparedStatement[]) => {
        batches++;
        batched += stmts.length;
        return db.batch(stmts);
      },
      exec: () => Promise.reject(new Error("exec is not expected")),
      dump: () => Promise.reject(new Error("dump is not expected")),
      withSession: () => {
        throw new Error("withSession is not expected");
      },
    } as unknown as D1Database;
    for (const stars of [3, 5]) {
      prepared.length = 0;
      batches = 0;
      batched = 0;
      const res = await call(
        rate(BOWL, { stars, turnstile: "tok" }),
        undefined,
        env({ DB: counting }),
      );
      expect(res.status).toBe(200);
      expect(batches).toBe(1);
      // Everything prepared went into the batch except the one limits upsert.
      expect(prepared.length).toBe(batched + 1);
      expect(prepared.filter((sql) => sql.includes("INTO limits"))).toHaveLength(1);
    }
  });

  it("shows the caller's stars on GET /api/bowls/:id afterwards", async () => {
    mockSiteverify(PASS);
    await call(rate(BOWL, { stars: 3, turnstile: "tok" }), undefined, env());
    const res = await call(
      `http://localhost/api/bowls/${BOWL}`,
      { headers: { "x-anon-id": ANON } },
      env(),
    );
    const out = await res.json<{ mine: number | null; count: number; score: number }>();
    expect(out.mine).toBe(3);
    expect(out.count).toBe(1);
    expect(out.score).toBe(bayesScore(3, 1));
  });

  it("rejects a body that is not { stars, turnstile } with 400 bad_request", async () => {
    const { spy } = mockSiteverify(PASS);
    const bodies: unknown[] = [
      null,
      [],
      "5",
      {},
      { stars: 5 },
      { turnstile: "tok" },
      { stars: "5", turnstile: "tok" },
      { stars: 5, turnstile: 7 },
      { stars: 0, turnstile: "tok" },
      { stars: 6, turnstile: "tok" },
      { stars: 3.5, turnstile: "tok" },
      { stars: -1, turnstile: "tok" },
    ];
    for (const body of bodies) {
      const res = await call(rate(BOWL, body), undefined, env());
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(await errorCode(res)).toBe("bad_request");
    }
    for (const raw of ["{not json", "x".repeat(5000)]) {
      const res = await call(rate(BOWL, null, { raw }), undefined, env());
      expect(res.status).toBe(400);
      expect(await errorCode(res)).toBe("bad_request");
    }
    expect(spy).not.toHaveBeenCalled();
    expect(await stats()).toEqual({ rating_sum: 0, rating_count: 0, score: 3.5 });
  });

  it("rejects a missing or malformed X-Anon-Id with 400 bad_request", async () => {
    const { spy } = mockSiteverify(PASS);
    for (const a of [null, "", "not-a-uuid", `${ANON}x`]) {
      const res = await call(
        rate(BOWL, { stars: 4, turnstile: "tok" }, { anon: a }),
        undefined,
        env(),
      );
      expect(res.status, String(a)).toBe(400);
      expect(await errorCode(res)).toBe("bad_request");
    }
    expect(spy).not.toHaveBeenCalled();
  });

  it("answers 404 not_found for a malformed id or a bowl that does not exist, writing nothing", async () => {
    mockSiteverify(PASS);
    for (const id of ["x", "%3Cscript%3E", "AAAAAAAAAAAA"]) {
      const res = await call(rate(id, { stars: 4, turnstile: "tok" }), undefined, env());
      expect(res.status, id).toBe(404);
      expect(await errorCode(res)).toBe("not_found");
    }
    const res = await call(rate("AAAAAAAAAAA", { stars: 4, turnstile: "tok" }), undefined, env());
    expect(res.status).toBe(404);
    expect(await errorCode(res)).toBe("not_found");
    expect(await count("SELECT COUNT(*) AS n FROM ratings")).toBe(0);
    expect(await count("SELECT COUNT(*) AS n FROM rating_daily")).toBe(0);
    expect(await count("SELECT COUNT(*) AS n FROM events")).toBe(0);
    expect(await count("SELECT COUNT(*) AS n FROM quota")).toBe(0);
  });

  it("answers 503 and writes nothing when the HMAC secret is unset", async () => {
    const { spy } = mockSiteverify(PASS);
    const res = await call(
      rate(BOWL, { stars: 4, turnstile: "tok" }),
      undefined,
      env({ HMAC_KEY: undefined as unknown as string }),
    );
    expect(res.status).toBe(503);
    expect(await errorCode(res)).toBe("internal");
    expect(spy).not.toHaveBeenCalled();
    expect(await count("SELECT COUNT(*) AS n FROM ratings")).toBe(0);
  });

  it("answers 429 rate_limited when the per-minute burst binding refuses", async () => {
    const { spy } = mockSiteverify(PASS);
    const res = await call(
      rate(BOWL, { stars: 4, turnstile: "tok" }),
      undefined,
      env({ RATE_LIMITER: deny }),
    );
    expect(res.status).toBe(429);
    expect(await errorCode(res)).toBe("rate_limited");
    expect(spy).not.toHaveBeenCalled();
  });

  it("answers 429 rate_limited after 60 ratings in an hour from one client", async () => {
    mockSiteverify(PASS);
    for (let i = 0; i < 60; i++) {
      const res = await call(
        rate(BOWL, { stars: (i % 5) + 1, turnstile: "tok" }, { anon: anon(i) }),
        undefined,
        env(),
      );
      expect(res.status, String(i)).toBe(200);
    }
    const res = await call(rate(BOWL, { stars: 4, turnstile: "tok" }), undefined, env());
    expect(res.status).toBe(429);
    expect(await errorCode(res)).toBe("rate_limited");
    // Another client still gets through.
    const other = await call(
      rate(BOWL, { stars: 4, turnstile: "tok" }, { ip: "198.51.100.4" }),
      undefined,
      env(),
    );
    expect(other.status).toBe(200);
  });

  it("answers 403 turnstile_failed when siteverify says no, and writes nothing", async () => {
    mockSiteverify({ success: false });
    const res = await call(rate(BOWL, { stars: 4, turnstile: "tok" }), undefined, env());
    expect(res.status).toBe(403);
    expect(await errorCode(res)).toBe("turnstile_failed");
    expect(await stats()).toEqual({ rating_sum: 0, rating_count: 0, score: 3.5 });
    expect(await count("SELECT COUNT(*) AS n FROM ratings")).toBe(0);
  });

  it("checks the token for the rate action with the bowl id as cdata in production", async () => {
    const prod = env({
      ENVIRONMENT: "production",
      TURNSTILE_SECRET: "0x4AAAAAAAnotATestSecretAtAll000000",
      TURNSTILE_HOSTS: "slopbowl.club",
    });
    const ok = { success: true, hostname: "slopbowl.club", action: "rate", cdata: BOWL };
    mockSiteverify({ ...ok, action: "publish" });
    expect((await call(rate(BOWL, { stars: 4, turnstile: "tok" }), undefined, prod)).status).toBe(
      403,
    );
    vi.restoreAllMocks();
    mockSiteverify({ ...ok, cdata: OTHER });
    expect((await call(rate(BOWL, { stars: 4, turnstile: "tok" }), undefined, prod)).status).toBe(
      403,
    );
    vi.restoreAllMocks();
    const { calls } = mockSiteverify(ok);
    expect((await call(rate(BOWL, { stars: 4, turnstile: "tok" }), undefined, prod)).status).toBe(
      200,
    );
    expect(calls[0]?.form.get("response")).toBe("tok");
  });

  it("counts a rating event and its rows in today's quota", async () => {
    mockSiteverify(PASS);
    await call(rate(BOWL, { stars: 4, turnstile: "tok" }), undefined, env());
    await call(rate(BOWL, { stars: 2, turnstile: "tok" }), undefined, env());
    const ev = await baseEnv.DB.prepare(
      "SELECT count FROM events WHERE day = ?1 AND name = 'rating'",
    )
      .bind(today())
      .first<{ count: number }>();
    expect(ev?.count).toBe(2);
    const q = await baseEnv.DB.prepare("SELECT rows_written FROM quota WHERE day = ?1")
      .bind(today())
      .first<{ rows_written: number }>();
    expect(q?.rows_written).toBe(12);
  });

  it("still rates past the day's soft write cap", async () => {
    mockSiteverify(PASS);
    await baseEnv.DB.prepare("INSERT INTO quota (day, rows_written) VALUES (?1, 90000)")
      .bind(today())
      .run();
    const res = await call(rate(BOWL, { stars: 4, turnstile: "tok" }), undefined, env());
    expect(res.status).toBe(200);
  });
});
