// M2 bowls (spec, Community (M2) Publish, API table, Security and abuse): publish, read and
// admin-delete a bowl. Only the code is read from a publish body; every stored field is derived
// here from the canonical code, so a client cannot post a name, macros or a score of its choosing.
import type { FeedItem, PublishRes } from "../../src/contracts/api.ts";
import { ALLERGENS, HEADERS } from "../../src/contracts/constants.ts";
import type { Bowl, Diet, ProteinFamily } from "../../src/contracts/domain.ts";
import { componentById, ingredientById } from "../../src/data/index.ts";
import { decode, encode } from "../../src/lib/codec.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import { roundMacros } from "../../src/lib/macros.ts";
import { checkAdmin } from "../api/admin-img.ts";
import type { Env } from "../env.ts";
import { apiError, json } from "../headers.ts";
import { checkLimit, ipBucket } from "../limits.ts";
import type { Handler } from "../router.ts";
import { verifyTurnstile } from "../turnstile.ts";

// A code is at most 96 characters and a Turnstile token at most 2048, so 4 KB is ample.
const MAX_BODY = 4096;
// A publish writes the bowl, the publish event, the limits row and the quota row.
const PUBLISH_ROWS = 4;
const ID = /^[A-Za-z0-9_-]{11}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// GET /api/bowls/:id: the feed card plus the caller's own stars (null when not rated or no id sent).
export type BowlRes = FeedItem & { mine: number | null };

type BowlRow = {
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
  score: number;
  mine: number | null;
};

const b64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

// 8 random bytes: 11 base64url characters, short enough for /b/<id> and far from colliding.
const newId = (): string => b64url(crypto.getRandomValues(new Uint8Array(8)));

const encoder = new TextEncoder();
let hmac: { secret: string; key: Promise<CryptoKey> } | undefined;

// The anonymous id is stored only as this HMAC (spec, Identity and abuse). Shared with ratings
// (T49), so a caller's stars can be found again. null when the secret is unset (fail closed).
export async function voterHash(env: Env, anonId: string): Promise<string | null> {
  // An unset Wrangler secret is undefined at runtime even though Env types it as a string.
  const secret = (env.HMAC_KEY as string | undefined) ?? "";
  if (secret === "") return null;
  if (hmac?.secret !== secret) {
    const key = crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    hmac = { secret, key };
  }
  const sig = await crypto.subtle.sign("HMAC", await hmac.key, encoder.encode(anonId));
  return b64url(new Uint8Array(sig));
}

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

// Only `code` and `turnstile` are read; any other field the client sends is ignored.
function parsePublish(text: string): { code: string; turnstile: string } | null {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  const { code, turnstile } = body as Record<string, unknown>;
  if (typeof code !== "string" || typeof turnstile !== "string") return null;
  return { code, turnstile };
}

// decode() keeps retired items so old links still render; a new post with one is refused.
function hasRetired(bowl: Bowl): boolean {
  const picks = [...bowl.base, ...bowl.protein, ...bowl.veg];
  return (
    picks.some((p) => ingredientById(p.id)?.retired === true) ||
    bowl.sauces.some((s) => s.some((id) => componentById(id)?.retired === true))
  );
}

// Image totals are running totals copied forward from the newest quota row, as in worker/quota.ts.
const latest = (col: string): string =>
  `COALESCE((SELECT ${col} FROM quota ORDER BY day DESC LIMIT 1), 0)`;

// POST /api/bowls. Check order: CPU-only checks, then the existing post (a re-publish spends no
// allowance and no token), then the burst binding, the hourly limit, Turnstile and one batch.
export const publishBowl: Handler = async (request, env) => {
  const bad = () => apiError(400, "bad_request", "Send { code, turnstile }.");
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return bad();
  const text = await readCapped(request, MAX_BODY);
  if (text === null) return bad();
  const body = parsePublish(text);
  if (!body) return bad();
  const { code } = body;

  const decoded = decode(code);
  if (!decoded.ok || hasRetired(decoded.bowl)) {
    return apiError(400, "invalid_code", "That bowl code is not valid.");
  }
  if (encode(decoded.bowl) !== code) {
    return apiError(400, "not_canonical", "That bowl code is not in canonical form.");
  }

  const existing = await env.DB.prepare("SELECT id FROM bowls WHERE code = ?1")
    .bind(code)
    .first<{ id: string }>();
  if (existing) return json({ id: existing.id, existed: true } satisfies PublishRes, 200);

  const ip = request.headers.get("cf-connecting-ip") ?? "";
  const tooMany = () => apiError(429, "rate_limited", "Slow down a little.");
  const burst = await env.RATE_LIMITER.limit({ key: `${ipBucket(ip)}:publish` });
  if (!burst.success) return tooMany();
  if (!(await checkLimit(env, ip, "publish"))) return tooMany();
  if (!(await verifyTurnstile(env, body.turnstile, "publish", code, ip || undefined))) {
    return apiError(403, "turnstile_failed", "The bot check failed.");
  }

  const d = deriveBowl(decoded.bowl);
  const m = roundMacros(d.macros);
  const id = newId();
  const now = Date.now();
  const day = new Date(now).toISOString().slice(0, 10);
  // A racing publish of the same code wins or loses on the UNIQUE code: the loser inserts nothing,
  // its event and quota writes see a different stored id and skip, and both read back one id.
  const mine = "EXISTS (SELECT 1 FROM bowls WHERE id = ?2)";
  const db = env.DB;
  const res = await db.batch([
    db
      .prepare(
        `INSERT INTO bowls (id, code, name, protein_family, diet, allergens, kcal, protein_g,
           carbs_g, fat_g, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11) ON CONFLICT (code) DO NOTHING`,
      )
      .bind(
        id,
        code,
        d.name,
        d.family,
        d.diet,
        d.allergenMask,
        m.kcal,
        m.protein,
        m.carbs,
        m.fat,
        Math.floor(now / 1000),
      ),
    db
      .prepare(
        `INSERT INTO events (day, name, count) SELECT ?1, 'publish', 1 WHERE ${mine}
         ON CONFLICT (day, name) DO UPDATE SET count = count + 1`,
      )
      .bind(day, id),
    // Publishes are never dropped at a cap (spec, Global caps), but their rows still count.
    db
      .prepare(
        `INSERT INTO quota (day, rows_written, images_count, images_bytes)
         SELECT ?1, ?3, ${latest("images_count")}, ${latest("images_bytes")} WHERE ${mine}
         ON CONFLICT (day) DO UPDATE SET rows_written = quota.rows_written + ?3`,
      )
      .bind(day, id, PUBLISH_ROWS),
    db.prepare("SELECT id FROM bowls WHERE code = ?1").bind(code),
  ]);
  const stored = (res[3]?.results[0] as { id: string } | undefined)?.id ?? id;
  const out: PublishRes = { id: stored, existed: stored !== id };
  return json(out, out.existed ? 200 : 201);
};

// GET /api/bowls/:id: one query, with the caller's own rating joined in by voter hash.
export const getBowl: Handler = async (request, env, params) => {
  const id = params["id"] ?? "";
  const notFound = () => apiError(404, "not_found", "No bowl here.");
  if (!ID.test(id)) return notFound();
  const anon = request.headers.get(HEADERS.anonId) ?? "";
  const voter = UUID.test(anon) ? await voterHash(env, anon) : null;
  const row = await env.DB.prepare(
    `SELECT b.id, b.code, b.name, b.protein_family, b.diet, b.allergens, b.kcal, b.protein_g,
       b.carbs_g, b.fat_g, b.rating_sum, b.rating_count, b.score, r.stars AS mine
     FROM bowls b LEFT JOIN ratings r ON r.bowl_id = b.id AND r.voter_hash = ?2
     WHERE b.id = ?1`,
  )
    .bind(id, voter)
    .first<BowlRow>();
  if (!row) return notFound();
  const out: BowlRes = {
    id: row.id,
    code: row.code,
    name: row.name,
    family: row.protein_family,
    diet: row.diet,
    allergens: ALLERGENS.filter((_, i) => (row.allergens & (1 << i)) !== 0),
    macros: { kcal: row.kcal, protein: row.protein_g, carbs: row.carbs_g, fat: row.fat_g },
    avg: row.rating_count > 0 ? row.rating_sum / row.rating_count : 0,
    count: row.rating_count,
    score: row.score,
    mine: row.mine,
  };
  return json(out);
};

// DELETE /api/bowls/:id (admin): ratings and rating_daily reference the bowl, so they go first.
export const deleteBowl: Handler = async (request, env, params) => {
  const admin = await checkAdmin(request, env);
  if (admin === "unset") return apiError(503, "internal", "Admin key is not configured.");
  if (admin === "unauthorized") return apiError(401, "unauthorized", "Missing or wrong admin key.");
  const id = params["id"] ?? "";
  const notFound = () => apiError(404, "not_found", "No bowl here.");
  if (!ID.test(id)) return notFound();
  const db = env.DB;
  const res = await db.batch([
    db.prepare("DELETE FROM ratings WHERE bowl_id = ?1").bind(id),
    db.prepare("DELETE FROM rating_daily WHERE bowl_id = ?1").bind(id),
    db.prepare("DELETE FROM bowls WHERE id = ?1").bind(id),
  ]);
  if (res[2]?.meta.changes !== 1) return notFound();
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
};
