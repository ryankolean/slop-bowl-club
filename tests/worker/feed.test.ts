// T50: the feed and the leaderboard (spec, Community (M2) Feed, Leaderboards, Ranking; API table).
// Scores are T49's to maintain, so these tests seed bowls.score and rating_daily rows directly.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiError, FeedItem, FeedRes } from "../../src/contracts/api.ts";
import { ALLERGENS } from "../../src/contracts/constants.ts";
import type { Allergen } from "../../src/contracts/domain.ts";
import { resetFeedCache } from "../../worker/m2/feed.ts";
import { baseEnv, call, migrate } from "./helpers.ts";

type Seed = {
  id: string;
  family?: string;
  diet?: string;
  allergens?: Allergen[];
  protein?: number;
  score?: number;
  sum?: number;
  count?: number;
  created?: number;
};

const NOW = Date.UTC(2026, 11, 7, 12, 0, 0);
const day = (daysAgo: number): string =>
  new Date(NOW - daysAgo * 86_400_000).toISOString().slice(0, 10);
const mask = (list: Allergen[]): number =>
  list.reduce((m, a) => m | (1 << ALLERGENS.indexOf(a)), 0);

async function seed(rows: Seed[]): Promise<void> {
  const db = baseEnv.DB;
  await db.batch(
    rows.map((r, i) =>
      db
        .prepare(
          `INSERT INTO bowls (id, code, name, protein_family, diet, allergens, kcal, protein_g,
             carbs_g, fat_g, rating_sum, rating_count, score, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, 600, ?7, 70, 20, ?8, ?9, ?10, ?11)`,
        )
        .bind(
          r.id,
          `code-${r.id}`,
          `Bowl ${r.id}`,
          r.family ?? "poultry",
          r.diet ?? "omni",
          mask(r.allergens ?? []),
          r.protein ?? 30,
          r.sum ?? 0,
          r.count ?? 0,
          r.score ?? 3.5,
          r.created ?? 1_000_000 + i,
        ),
    ),
  );
}

async function daily(bowl: string, daysAgo: number, sum: number, count: number): Promise<void> {
  await baseEnv.DB.prepare(
    "INSERT INTO rating_daily (bowl_id, day, sum, count) VALUES (?1, ?2, ?3, ?4)",
  )
    .bind(bowl, day(daysAgo), sum, count)
    .run();
}

async function get(path: string): Promise<Response> {
  return call(`http://localhost${path}`);
}

async function feed(query: string): Promise<FeedRes> {
  const res = await get(`/api/bowls?${query}`);
  expect(res.status).toBe(200);
  return res.json<FeedRes>();
}

const ids = (res: FeedRes): string[] => res.items.map((i) => i.id);

// Follows cursors to the end, so every test also proves the pages stitch together.
async function walk(query: string): Promise<{ ids: string[]; pages: number[] }> {
  const out: string[] = [];
  const pages: number[] = [];
  let cursor: string | null = null;
  for (let guard = 0; guard < 50; guard++) {
    const q: string = cursor === null ? query : `${query}&cursor=${encodeURIComponent(cursor)}`;
    const page = await feed(q);
    out.push(...ids(page));
    pages.push(page.items.length);
    cursor = page.cursor;
    if (cursor === null) break;
  }
  return { ids: out, pages };
}

const pad = (n: number): string => `b${String(n).padStart(2, "0")}`;

beforeEach(async () => {
  await migrate();
  await baseEnv.DB.batch([
    baseEnv.DB.prepare("DELETE FROM ratings"),
    baseEnv.DB.prepare("DELETE FROM rating_daily"),
    baseEnv.DB.prepare("DELETE FROM bowls"),
  ]);
  resetFeedCache();
  vi.spyOn(Date, "now").mockReturnValue(NOW);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /api/bowls sorting", () => {
  it("sorts Top all time by the stored score, ties by id", async () => {
    await seed([
      { id: "b1", score: 3.5 },
      { id: "b2", score: 4.2 },
      { id: "b3", score: 4.2 },
      { id: "b4", score: 2.1 },
    ]);
    expect(ids(await feed("sort=top&window=all"))).toEqual(["b2", "b3", "b1", "b4"]);
  });

  it("sorts New by created_at, newest first", async () => {
    await seed([
      { id: "b1", created: 100 },
      { id: "b2", created: 300 },
      { id: "b3", created: 200 },
    ]);
    expect(ids(await feed("sort=new"))).toEqual(["b2", "b3", "b1"]);
  });

  it("sorts Most protein by protein_g, ties by score", async () => {
    await seed([
      { id: "b1", protein: 40, score: 3 },
      { id: "b2", protein: 55, score: 3 },
      { id: "b3", protein: 40, score: 4.5 },
      { id: "b4", protein: 12, score: 5 },
    ]);
    expect(ids(await feed("sort=protein"))).toEqual(["b2", "b3", "b1", "b4"]);
  });

  it("ranks Top this week by the Bayesian score over the last 7 days of rating_daily", async () => {
    // Stored all-time scores point the other way, so only the weekly rows can order these.
    await seed([
      { id: "b1", score: 5 },
      { id: "b2", score: 1 },
      { id: "b3", score: 1 },
      { id: "b4", score: 5 },
    ]);
    await daily("b2", 0, 20, 4); // (17.5 + 20) / 9 = 4.17
    await daily("b3", 6, 10, 2); // (17.5 + 10) / 7 = 3.93
    await daily("b1", 7, 50, 10); // outside the window: b1 scores the prior 3.5
    await daily("b4", 1, 2, 2); // (17.5 + 2) / 7 = 2.79
    const res = await feed("sort=top&window=week");
    expect(ids(res)).toEqual(["b2", "b3", "b1", "b4"]);
    expect(res.items[0]?.score).toBeCloseTo(37.5 / 9, 10);
    expect(res.items[2]?.score).toBe(3.5);
  });

  it("defaults to Top this week", async () => {
    await seed([{ id: "b1" }, { id: "b2" }]);
    await daily("b2", 0, 5, 1);
    expect(ids(await feed(""))).toEqual(["b2", "b1"]);
  });

  it("answers the FeedItem shape", async () => {
    await seed([
      {
        id: "b1",
        family: "soy-seitan",
        diet: "vegan",
        allergens: ["soy", "sesame"],
        protein: 33,
        sum: 9,
        count: 2,
        score: 3.71,
      },
    ]);
    const item = (await feed("sort=new")).items[0];
    expect(item).toEqual({
      id: "b1",
      code: "code-b1",
      name: "Bowl b1",
      family: "soy-seitan",
      diet: "vegan",
      allergens: ["sesame", "soy"],
      macros: { kcal: 600, protein: 33, carbs: 70, fat: 20 },
      avg: 4.5,
      count: 2,
      score: 3.71,
    } satisfies FeedItem);
  });
});

describe("GET /api/bowls keyset pagination", () => {
  it("pages 20 at a time and returns every bowl once, in order, ending with a null cursor", async () => {
    // 45 bowls with many score ties, so the id tiebreak carries across page edges.
    const tiers = [4, 3.5, 2];
    const scoreOf = (i: number): number => tiers[i % 3] ?? 0;
    await seed(Array.from({ length: 45 }, (_, i) => ({ id: pad(i), score: scoreOf(i) })));
    const { ids: all, pages } = await walk("sort=top&window=all");
    expect(pages).toEqual([20, 20, 5]);
    const want = Array.from({ length: 45 }, (_, i) => ({ id: pad(i), s: scoreOf(i) }))
      .sort((a, b) => b.s - a.s || a.id.localeCompare(b.id))
      .map((r) => r.id);
    expect(all).toEqual(want);
  });

  it("keeps fractional weekly scores exact across pages", async () => {
    await seed(Array.from({ length: 25 }, (_, i) => ({ id: pad(i) })));
    // Thirds and sevenths never round-trip as short decimals.
    for (let i = 0; i < 25; i++) await daily(pad(i), i % 7, (i % 5) + 1, (i % 3) + 1);
    const { ids: all } = await walk("sort=top&window=week");
    expect(all).toHaveLength(25);
    expect(new Set(all).size).toBe(25);
    const first = await feed("sort=top&window=week");
    expect(ids(first)).toEqual(all.slice(0, 20));
  });

  it("pages New and Most protein with their own keys", async () => {
    await seed(
      Array.from({ length: 30 }, (_, i) => ({
        id: pad(i),
        created: 500 - (i % 4),
        protein: 20 + (i % 3),
        score: 3 + (i % 2),
      })),
    );
    const byNew = await walk("sort=new");
    expect(byNew.pages).toEqual([20, 10]);
    expect(new Set(byNew.ids).size).toBe(30);
    const byProtein = await walk("sort=protein");
    expect(byProtein.pages).toEqual([20, 10]);
    expect(new Set(byProtein.ids).size).toBe(30);
    expect(byProtein.ids.slice(0, 3)).toEqual(["b05", "b11", "b17"]);
  });

  it("answers a null cursor when one page holds everything", async () => {
    await seed(Array.from({ length: 20 }, (_, i) => ({ id: pad(i) })));
    const res = await feed("sort=new");
    expect(res.items).toHaveLength(20);
    expect(res.cursor).toBeNull();
  });
});

describe("GET /api/bowls filters", () => {
  beforeEach(async () => {
    await seed([
      { id: "v1", family: "soy-seitan", diet: "vegan", allergens: ["soy"] },
      { id: "v2", family: "beans-legumes", diet: "vegan", allergens: [] },
      { id: "g1", family: "eggs-dairy", diet: "vegetarian", allergens: ["egg", "dairy"] },
      { id: "o1", family: "poultry", diet: "omni", allergens: ["peanut", "sesame"] },
      { id: "o2", family: "seafood", diet: "omni", allergens: ["fish"] },
    ]);
  });

  it("filters by protein family", async () => {
    expect(ids(await feed("sort=new&family=seafood"))).toEqual(["o2"]);
  });

  it("treats Vegetarian as vegan or vegetarian, and Vegan as vegan only", async () => {
    expect(ids(await feed("sort=new&diet=vegetarian")).sort()).toEqual(["g1", "v1", "v2"]);
    expect(ids(await feed("sort=new&diet=vegan")).sort()).toEqual(["v1", "v2"]);
  });

  it("keeps only bowls free of every listed allergen", async () => {
    expect(ids(await feed("sort=new&freeOf=peanut,soy")).sort()).toEqual(["g1", "o2", "v2"]);
    expect(ids(await feed("sort=new&freeOf=fish")).sort()).toEqual(["g1", "o1", "v1", "v2"]);
  });

  it("combines filters with AND", async () => {
    expect(ids(await feed("sort=new&diet=vegan&freeOf=soy"))).toEqual(["v2"]);
    expect(ids(await feed("sort=new&family=poultry&diet=vegan"))).toEqual([]);
  });

  it("treats empty parameters as absent", async () => {
    expect(ids(await feed("sort=new&family=&diet=&freeOf="))).toHaveLength(5);
  });

  it.each([
    ["an unknown sort", "sort=hot"],
    ["an unknown window", "window=month"],
    ["an unknown family", "family=tofu"],
    ["an unknown diet", "diet=omni"],
    ["an unknown allergen", "freeOf=peanut,celery"],
    ["a malformed cursor", "sort=new&cursor=%%%"],
    ["a cursor that is not JSON", `sort=new&cursor=${btoa("nope")}`],
    ["an oversized cursor", `sort=new&cursor=${"A".repeat(201)}`],
  ])("answers 400 bad_request for %s", async (_name, query) => {
    const res = await get(`/api/bowls?${query}`);
    expect(res.status).toBe(400);
    expect((await res.json<ApiError>()).error.code).toBe("bad_request");
  });

  it("refuses a cursor from another sort", async () => {
    await seed(Array.from({ length: 25 }, (_, i) => ({ id: pad(i) })));
    const { cursor } = await feed("sort=new");
    expect(cursor).not.toBeNull();
    const res = await get(`/api/bowls?sort=protein&cursor=${encodeURIComponent(cursor ?? "")}`);
    expect(res.status).toBe(400);
    expect((await res.json<ApiError>()).error.code).toBe("bad_request");
  });
});

describe("feed isolate cache", () => {
  it("serves the same query from the isolate for 60 s", async () => {
    await seed([{ id: "b1" }]);
    expect(ids(await feed("sort=new"))).toEqual(["b1"]);
    await seed([{ id: "b2", created: 9_999_999 }]);
    vi.spyOn(Date, "now").mockReturnValue(NOW + 59_000);
    expect(ids(await feed("sort=new"))).toEqual(["b1"]);
    vi.spyOn(Date, "now").mockReturnValue(NOW + 60_000);
    expect(ids(await feed("sort=new"))).toEqual(["b2", "b1"]);
  });

  it("shares one entry across parameter order and keeps different queries apart", async () => {
    await seed([{ id: "b1", diet: "vegan" }]);
    expect(ids(await feed("sort=new&diet=vegan&freeOf=soy,peanut"))).toEqual(["b1"]);
    await seed([{ id: "b2", diet: "vegan", created: 9_999_999 }]);
    expect(ids(await feed("freeOf=peanut,soy&diet=vegan&sort=new"))).toEqual(["b1"]);
    expect(ids(await feed("sort=new&diet=vegetarian"))).toEqual(["b2", "b1"]);
  });
});

describe("GET /api/leaderboard", () => {
  it("answers the top 10 of a family this week, by default", async () => {
    await seed([
      ...Array.from({ length: 12 }, (_, i) => ({ id: pad(i), family: "soy-seitan", score: 1 })),
      { id: "x1", family: "beef", score: 5 },
    ]);
    for (let i = 0; i < 12; i++) await daily(pad(i), 0, i, 1);
    await daily("x1", 0, 100, 20);
    const res = await get("/api/leaderboard?family=soy-seitan");
    expect(res.status).toBe(200);
    const body = await res.json<FeedRes>();
    expect(ids(body)).toEqual(Array.from({ length: 10 }, (_, i) => pad(11 - i)));
    expect(body.cursor).toBeNull();
  });

  it("ranks all time by the stored score", async () => {
    await seed([
      { id: "b1", family: "beef", score: 3.9 },
      { id: "b2", family: "beef", score: 4.4 },
      { id: "b3", family: "pork", score: 5 },
    ]);
    const res = await get("/api/leaderboard?family=beef&window=all");
    expect(ids(await res.json<FeedRes>())).toEqual(["b2", "b1"]);
  });

  it("is cached in the isolate for 60 s", async () => {
    await seed([{ id: "b1", family: "beef", score: 4 }]);
    const first = await get("/api/leaderboard?family=beef&window=all");
    expect(ids(await first.json<FeedRes>())).toEqual(["b1"]);
    await seed([{ id: "b2", family: "beef", score: 5 }]);
    const cached = await get("/api/leaderboard?window=all&family=beef");
    expect(ids(await cached.json<FeedRes>())).toEqual(["b1"]);
    vi.spyOn(Date, "now").mockReturnValue(NOW + 60_000);
    const fresh = await get("/api/leaderboard?family=beef&window=all");
    expect(ids(await fresh.json<FeedRes>())).toEqual(["b2", "b1"]);
  });

  it.each([
    ["an unknown family", "family=tofu"],
    ["an unknown window", "family=beef&window=month"],
  ])("answers 400 bad_request for %s", async (_name, query) => {
    const res = await get(`/api/leaderboard?${query}`);
    expect(res.status).toBe(400);
    expect((await res.json<ApiError>()).error.code).toBe("bad_request");
  });
});
