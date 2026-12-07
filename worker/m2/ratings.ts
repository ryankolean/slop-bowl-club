// M2 ratings (spec, Community (M2) Rate, Ranking, D1 schema sketch, Security and abuse): one rating
// per browser per bowl, and re-rating replaces the earlier vote. Every rating write is one D1
// batch, so the bowl's totals, its score and today's rating_daily row never drift apart.
import type { FeedItem, RateBody } from "../../src/contracts/api.ts";
import { BAYES, HEADERS } from "../../src/contracts/constants.ts";
import type { Env } from "../env.ts";
import { apiError, json } from "../headers.ts";
import { checkLimit, ipBucket } from "../limits.ts";
import type { Handler } from "../router.ts";
import { verifyTurnstile } from "../turnstile.ts";
import { voterHash } from "./bowls.ts";

// Stars and a Turnstile token (at most 2048 characters): 4 KB is ample.
const MAX_BODY = 4096;
// A rating writes ratings, bowls, rating_daily, the rating event, the limits row and the quota row.
const RATING_ROWS = 6;
const ID = /^[A-Za-z0-9_-]{11}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/bowls/:id/rating: the bowl's stats after the write, so spoons update without a refetch.
export type RateRes = Pick<FeedItem, "id" | "avg" | "count" | "score"> & { mine: number };

type StatsRow = { rating_sum: number; rating_count: number; score: number; mine: number };

// Reads at most `max` bytes, so a missing or lying Content-Length cannot make the Worker buffer an
// unbounded body.
async function readCapped(request: Request, max: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = (request.body as ReadableStream<Uint8Array>).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    bytes.set(c, at);
    at += c.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

// Only `stars` and `turnstile` are read; any other field the client sends is ignored.
function parseRate(text: string): RateBody | null {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  const { stars, turnstile } = body as Record<string, unknown>;
  if (typeof turnstile !== "string") return null;
  if (stars !== 1 && stars !== 2 && stars !== 3 && stars !== 4 && stars !== 5) return null;
  return { stars, turnstile };
}

// The voter's earlier vote, read inside the batch before the ratings upsert, so the deltas below
// see the old stars. ?1 is the bowl id and ?2 the voter hash in every statement that uses them.
const OLD = "(SELECT stars FROM ratings WHERE bowl_id = ?1 AND voter_hash = ?2)";
const D_SUM = `(?3 - COALESCE(${OLD}, 0))`;
const D_COUNT = `(CASE WHEN ${OLD} IS NULL THEN 1 ELSE 0 END)`;
const BOWL_EXISTS = "EXISTS (SELECT 1 FROM bowls WHERE id = ?1)";

// Image totals are running totals copied forward from the newest quota row, as in worker/quota.ts.
const latest = (col: string): string =>
  `COALESCE((SELECT ${col} FROM quota ORDER BY day DESC LIMIT 1), 0)`;

// POST /api/bowls/:id/rating. Check order: CPU-only checks, then the burst binding, the hourly
// limit, Turnstile (action `rate`, cdata = bowl id) and one batch.
export const rateBowl: Handler = async (request, env: Env, params) => {
  const bad = () => apiError(400, "bad_request", "Send { stars: 1 to 5, turnstile }.");
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return bad();
  const text = await readCapped(request, MAX_BODY);
  if (text === null) return bad();
  const body = parseRate(text);
  if (!body) return bad();

  const id = params["id"] ?? "";
  const notFound = () => apiError(404, "not_found", "No bowl here.");
  if (!ID.test(id)) return notFound();

  const anon = request.headers.get(HEADERS.anonId) ?? "";
  if (!UUID.test(anon)) return apiError(400, "bad_request", "Send an X-Anon-Id header.");
  const voter = await voterHash(env, anon);
  if (voter === null) return apiError(503, "internal", "Ratings are not configured.");

  const ip = request.headers.get("cf-connecting-ip") ?? "";
  const tooMany = () => apiError(429, "rate_limited", "Slow down a little.");
  const burst = await env.RATE_LIMITER.limit({ key: `${ipBucket(ip)}:rating` });
  if (!burst.success) return tooMany();
  if (!(await checkLimit(env, ip, "rating"))) return tooMany();
  if (!(await verifyTurnstile(env, body.turnstile, "rate", id, ip || undefined))) {
    return apiError(403, "turnstile_failed", "The bot check failed.");
  }

  const now = Date.now();
  const day = new Date(now).toISOString().slice(0, 10);
  const { stars } = body;
  const db = env.DB;
  // One transaction. The bowls and rating_daily deltas run before the ratings upsert, so they read
  // the old vote; a re-rate moves the sum by new minus old stars and leaves the count alone. Every
  // write needs the bowl to exist, so a rating for a missing bowl writes nothing.
  const res = await db.batch([
    db
      .prepare(
        `UPDATE bowls SET
           rating_sum = rating_sum + ${D_SUM},
           rating_count = rating_count + ${D_COUNT},
           score = (?4 * ?5 + rating_sum + ${D_SUM}) / (?4 + rating_count + ${D_COUNT})
         WHERE id = ?1`,
      )
      .bind(id, voter, stars, BAYES.C, BAYES.m),
    db
      .prepare(
        `INSERT INTO rating_daily (bowl_id, day, sum, count)
         SELECT ?1, ?4, ${D_SUM}, ${D_COUNT} WHERE ${BOWL_EXISTS}
         ON CONFLICT (bowl_id, day) DO UPDATE SET
           sum = rating_daily.sum + excluded.sum,
           count = rating_daily.count + excluded.count`,
      )
      .bind(id, voter, stars, day),
    db
      .prepare(
        `INSERT INTO ratings (bowl_id, voter_hash, stars, created_at, updated_at)
         SELECT ?1, ?2, ?3, ?4, ?4 WHERE ${BOWL_EXISTS}
         ON CONFLICT (bowl_id, voter_hash) DO UPDATE SET
           stars = excluded.stars, updated_at = excluded.updated_at`,
      )
      .bind(id, voter, stars, Math.floor(now / 1000)),
    db
      .prepare(
        `INSERT INTO events (day, name, count) SELECT ?2, 'rating', 1 WHERE ${BOWL_EXISTS}
         ON CONFLICT (day, name) DO UPDATE SET count = count + 1`,
      )
      .bind(id, day),
    // Ratings are never dropped at a cap (spec, Global caps), but their rows still count.
    db
      .prepare(
        `INSERT INTO quota (day, rows_written, images_count, images_bytes)
         SELECT ?2, ?3, ${latest("images_count")}, ${latest("images_bytes")} WHERE ${BOWL_EXISTS}
         ON CONFLICT (day) DO UPDATE SET rows_written = quota.rows_written + ?3`,
      )
      .bind(id, day, RATING_ROWS),
    db
      .prepare(
        `SELECT b.rating_sum, b.rating_count, b.score, r.stars AS mine
         FROM bowls b JOIN ratings r ON r.bowl_id = b.id AND r.voter_hash = ?2
         WHERE b.id = ?1`,
      )
      .bind(id, voter),
  ]);
  const row = res[5]?.results[0] as StatsRow | undefined;
  if (!row) return notFound();
  const out: RateRes = {
    id,
    avg: row.rating_count > 0 ? row.rating_sum / row.rating_count : 0,
    count: row.rating_count,
    score: row.score,
    mine: row.mine,
  };
  return json(out);
};
