// M2 feed and leaderboard (spec, Community (M2) Feed, Leaderboards, Ranking; API table). Each
// request is at most one D1 query, and answers are kept in the isolate for 60 s per normalized query.
import type { FeedItem, FeedQuery, FeedRes } from "../../src/contracts/api.ts";
import { ALLERGENS, PROTEIN_FAMILIES } from "../../src/contracts/constants.ts";
import type { Allergen, Diet, ProteinFamily } from "../../src/contracts/domain.ts";
import type { Env } from "../env.ts";
import { apiError } from "../headers.ts";
import type { Handler } from "../router.ts";

const PAGE = 20;
const BOARD = 10;
const TTL_MS = 60_000;
// Bounds the isolate's memory: filter combinations times cursors is unbounded otherwise.
const CACHE_MAX = 256;
const DAY_MS = 86_400_000;

// Bayesian prior (spec, Ranking): score = (C * m + sum) / (C + count), m = 3.5, C = 5.
const PRIOR_WEIGHT = 5;
const PRIOR_MEAN = 3.5;

type Sort = FeedQuery["sort"];
type Window = FeedQuery["window"];
type Filters = {
  family: ProteinFamily | undefined;
  diet: "vegan" | "vegetarian" | undefined;
  freeOf: number;
};

// A cursor is the last item's sort key, tagged with its order so a key from another sort is refused.
// On the wire: [order, a, id], or [order, a, b, id] for protein. a is the score (top), created_at
// (new) or protein_g (protein); b is the score that breaks protein ties.
type Order = "top-all" | "top-week" | "new" | "protein";
type Cursor = { a: number; b: number; id: string };

type Row = {
  id: string;
  code: string;
  name: string;
  protein_family: ProteinFamily;
  diet: Diet;
  allergens: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  rating_sum: number;
  rating_count: number;
  created_at: number;
  s: number;
};

const cache = new Map<string, { at: number; body: string }>();

// Tests share one isolate across cases, so they start each one from an empty cache.
export function resetFeedCache(): void {
  cache.clear();
}

const b64urlEncode = (text: string): string =>
  btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

// A real cursor is under 80 characters; the cap keeps hostile ones out of atob and the cache keys.
const CURSOR_MAX = 200;

function decodeCursor(raw: string, order: Order): Cursor | null {
  if (raw.length > CURSOR_MAX) return null;
  let value: unknown;
  try {
    value = JSON.parse(atob(raw.replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
  if (!Array.isArray(value) || value[0] !== order) return null;
  const nums = order === "protein" ? 2 : 1;
  if (value.length !== nums + 2) return null;
  for (let i = 1; i <= nums; i++) {
    if (typeof value[i] !== "number" || !Number.isFinite(value[i])) return null;
  }
  const id: unknown = value[nums + 1];
  if (typeof id !== "string") return null;
  return { a: value[1] as number, b: nums === 2 ? (value[2] as number) : 0, id };
}

function cursorOf(order: Order, row: Row): string {
  const key =
    order === "new"
      ? [order, row.created_at, row.id]
      : order === "protein"
        ? [order, row.protein_g, row.s, row.id]
        : [order, row.s, row.id];
  return b64urlEncode(JSON.stringify(key));
}

// Empty values count as absent (the spec's own example sends `family=`).
const param = (url: URL, name: string): string | undefined =>
  url.searchParams.get(name) || undefined;

function parseWindow(url: URL): Window | null {
  const w = param(url, "window") ?? "week";
  return w === "week" || w === "all" ? w : null;
}

function parseFamily(url: URL): ProteinFamily | undefined | null {
  const f = param(url, "family");
  if (f === undefined) return undefined;
  return (PROTEIN_FAMILIES as readonly string[]).includes(f) ? (f as ProteinFamily) : null;
}

function parseFilters(url: URL): Filters | null {
  const family = parseFamily(url);
  if (family === null) return null;
  const diet = param(url, "diet");
  if (diet !== undefined && diet !== "vegan" && diet !== "vegetarian") return null;
  let freeOf = 0;
  for (const a of (param(url, "freeOf") ?? "").split(",").filter((x) => x !== "")) {
    const bit = ALLERGENS.indexOf(a as Allergen);
    if (bit < 0) return null;
    freeOf |= 1 << bit;
  }
  return { family, diet, freeOf };
}

// UTC days, as rating_daily is keyed by the day of the write.
const weekStart = (now: number): string => new Date(now - 6 * DAY_MS).toISOString().slice(0, 10);

const COLS = `id, code, name, protein_family, diet, allergens, kcal, protein_g, carbs_g, fat_g,
  rating_sum, rating_count, created_at`;

// Builds the single query. The weekly score is computed from rating_daily in a subquery and then
// filtered and sorted like the stored score, so one keyset path serves both windows.
function buildQuery(
  order: Order,
  filters: Filters,
  cursor: Cursor | null,
  limit: number,
  now: number,
): { sql: string; binds: (string | number)[] } {
  const binds: (string | number)[] = [];
  const bind = (v: string | number): string => {
    binds.push(v);
    return `?${binds.length}`;
  };

  const source =
    order === "top-week"
      ? `(SELECT b.*, (${PRIOR_WEIGHT * PRIOR_MEAN} + COALESCE(w.sum, 0)) * 1.0
            / (${PRIOR_WEIGHT} + COALESCE(w.count, 0)) AS s
          FROM bowls b LEFT JOIN (
            SELECT bowl_id, SUM(sum) AS sum, SUM(count) AS count FROM rating_daily
            WHERE day >= ${bind(weekStart(now))} GROUP BY bowl_id
          ) w ON w.bowl_id = b.id)`
      : `(SELECT *, score AS s FROM bowls)`;

  const where: string[] = [];
  if (filters.family) where.push(`protein_family = ${bind(filters.family)}`);
  if (filters.diet === "vegan") where.push(`diet = 'vegan'`);
  if (filters.diet === "vegetarian") where.push(`diet IN ('vegan', 'vegetarian')`);
  if (filters.freeOf !== 0) where.push(`(allergens & ${bind(filters.freeOf)}) = 0`);

  let orderBy: string;
  if (order === "new") {
    orderBy = "created_at DESC, id";
    if (cursor) {
      const { a, id } = cursor;
      where.push(`(created_at < ${bind(a)} OR (created_at = ${bind(a)} AND id > ${bind(id)}))`);
    }
  } else if (order === "protein") {
    orderBy = "protein_g DESC, s DESC, id";
    if (cursor) {
      const { a, b, id } = cursor;
      where.push(
        `(protein_g < ${bind(a)} OR (protein_g = ${bind(a)} AND (s < ${bind(b)}
          OR (s = ${bind(b)} AND id > ${bind(id)}))))`,
      );
    }
  } else {
    orderBy = "s DESC, id";
    if (cursor) {
      const { a, id } = cursor;
      where.push(`(s < ${bind(a)} OR (s = ${bind(a)} AND id > ${bind(id)}))`);
    }
  }

  const sql = `SELECT ${COLS}, s FROM ${source}
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY ${orderBy} LIMIT ${limit}`;
  return { sql, binds };
}

function toItem(row: Row): FeedItem {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    family: row.protein_family,
    diet: row.diet,
    allergens: ALLERGENS.filter((_, i) => (row.allergens & (1 << i)) !== 0),
    macros: { kcal: row.kcal, protein: row.protein_g, carbs: row.carbs_g, fat: row.fat_g },
    avg: row.rating_count > 0 ? row.rating_sum / row.rating_count : 0,
    count: row.rating_count,
    score: row.s,
  };
}

async function cached(key: string, load: () => Promise<FeedRes>): Promise<Response> {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && now - hit.at < TTL_MS) return jsonText(hit.body);
  const body = JSON.stringify(await load());
  cache.delete(key);
  if (cache.size >= CACHE_MAX) {
    // Map keeps insertion order, so the first key is the oldest entry.
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { at: now, body });
  return jsonText(body);
}

const jsonText = (body: string): Response =>
  new Response(body, {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

async function run(
  env: Env,
  order: Order,
  filters: Filters,
  cursor: Cursor | null,
  limit: number,
): Promise<Row[]> {
  const { sql, binds } = buildQuery(order, filters, cursor, limit, Date.now());
  const { results } = await env.DB.prepare(sql)
    .bind(...binds)
    .all<Row>();
  return results;
}

const bad = (message: string): Response => apiError(400, "bad_request", message);

// GET /api/bowls?sort=top|new|protein&window=week|all&family=&diet=&freeOf=&cursor=
export const listBowls: Handler = async (request, env) => {
  const url = new URL(request.url);
  const sort = param(url, "sort") ?? "top";
  if (sort !== "top" && sort !== "new" && sort !== "protein") return bad("Unknown sort.");
  const window = parseWindow(url);
  if (!window) return bad("Unknown window.");
  const filters = parseFilters(url);
  if (!filters) return bad("Unknown filter value.");
  // The window only applies to Top (spec, Feed: "Top (this week, all time), New, Most protein").
  const order: Order = sort === "top" ? `top-${window}` : (sort satisfies Exclude<Sort, "top">);
  const rawCursor = param(url, "cursor");
  const cursor = rawCursor === undefined ? null : decodeCursor(rawCursor, order);
  if (rawCursor !== undefined && !cursor) return bad("Bad cursor.");

  const key = JSON.stringify(["feed", order, filters, rawCursor ?? null]);
  return cached(key, async () => {
    // One extra row says whether another page exists without a COUNT query.
    const rows = await run(env, order, filters, cursor, PAGE + 1);
    const page = rows.slice(0, PAGE);
    const last = page[page.length - 1];
    return {
      items: page.map(toItem),
      cursor: rows.length > PAGE && last ? cursorOf(order, last) : null,
    };
  });
};

// GET /api/leaderboard?family=&window=week|all: top 10, no paging.
export const leaderboard: Handler = async (request, env) => {
  const url = new URL(request.url);
  const window = parseWindow(url);
  if (!window) return bad("Unknown window.");
  const family = parseFamily(url);
  if (family === null) return bad("Unknown family.");
  const order: Order = `top-${window}`;
  const filters: Filters = { family, diet: undefined, freeOf: 0 };
  const key = JSON.stringify(["board", order, family ?? null]);
  return cached(key, async () => ({
    items: (await run(env, order, filters, null, BOARD)).map(toItem),
    cursor: null,
  }));
};
