// The M2 client calls (spec, Community (M2); Identity and abuse; C11): publish a bowl, read one, and
// rate it. The anonymous id lives in localStorage and travels only in the X-Anon-Id header. Every
// response is checked at the boundary: anything off-shape is a failure, never a crash. `src/` never
// imports `worker/`, so the two response shapes the Worker adds beside C11 are rebuilt here.
import type { FeedItem, PublishBody, PublishRes, RateBody } from "../../contracts/api.ts";
import {
  ALLERGENS,
  HEADERS,
  PROTEIN_FAMILIES,
  STORAGE_KEYS,
  TURNSTILE_SITE_KEY,
} from "../../contracts/constants.ts";
import type { Allergen, Diet, ProteinFamily } from "../../contracts/domain.ts";
import { getPlatform } from "../../platform/index.ts";
import type { StorageAdapter } from "../../platform/types.ts";
import { getTurnstileToken } from "../../share/index.ts";

export type Stars = RateBody["stars"];
/** GET /api/bowls/:id: the feed card plus the caller's own stars (null when not rated). */
export type BowlRes = FeedItem & { mine: Stars | null };
/** POST /api/bowls/:id/rating: the bowl's stats after the vote. */
export type RateRes = Pick<FeedItem, "id" | "avg" | "count" | "score"> & { mine: Stars };

/** Cloudflare's dummy token, the one its test site keys hand out (see turnstile token() below). */
export const TEST_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";

export type CommunityDeps = {
  fetch: typeof fetch;
  storage: StorageAdapter;
  token: (action: "publish" | "rate", cdata: string) => Promise<string | null>;
  uuid: () => string;
};

// Local and CI bundles carry no Turnstile site key, so they send the dummy token the Worker's test
// secret accepts. A production build always has a key; without one it gets no token and the call
// fails closed instead of posting.
function token(action: "publish" | "rate", cdata: string): Promise<string | null> {
  if (TURNSTILE_SITE_KEY) return getTurnstileToken(action, cdata);
  return Promise.resolve(import.meta.env.MODE === "production" ? null : TEST_TOKEN);
}

export function browserDeps(): CommunityDeps {
  return {
    fetch: (input, init) => fetch(input, init),
    storage: getPlatform().storage,
    token,
    uuid: () => crypto.randomUUID(),
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID = /^[A-Za-z0-9_-]{11}$/;

/** This browser's anonymous id, made on first need. */
export function anonId(d: Pick<CommunityDeps, "storage" | "uuid">): string {
  const held = d.storage.get<unknown>("local", STORAGE_KEYS.local.anonId);
  if (typeof held === "string" && UUID.test(held)) return held;
  const id = d.uuid();
  d.storage.set("local", STORAGE_KEYS.local.anonId, id);
  return id;
}

const FAMILIES: ReadonlySet<string> = new Set<string>(PROTEIN_FAMILIES);
const DIETS: ReadonlySet<string> = new Set<Diet>(["vegan", "vegetarian", "omni"]);
const ALLERGEN_SET: ReadonlySet<string> = new Set<string>(ALLERGENS);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isStars = (v: unknown): v is Stars => v === 1 || v === 2 || v === 3 || v === 4 || v === 5;

export function parseBowl(v: unknown): BowlRes | null {
  if (!isObj(v)) return null;
  const { id, code, name, family, diet, allergens, macros, avg, count, score, mine } = v;
  if (typeof id !== "string" || !ID.test(id)) return null;
  if (typeof code !== "string" || typeof name !== "string") return null;
  if (typeof family !== "string" || !FAMILIES.has(family)) return null;
  if (typeof diet !== "string" || !DIETS.has(diet)) return null;
  if (!Array.isArray(allergens) || !allergens.every((a) => ALLERGEN_SET.has(String(a)))) {
    return null;
  }
  if (!isObj(macros)) return null;
  const { kcal, protein, carbs, fat } = macros;
  if (![kcal, protein, carbs, fat, avg, count, score].every(isNum)) return null;
  if (mine !== null && !isStars(mine)) return null;
  return {
    id,
    code,
    name,
    family: family as ProteinFamily,
    diet: diet as Diet,
    allergens: allergens as Allergen[],
    macros: { kcal: kcal as number, protein: protein as number, carbs: carbs as number, fat: fat as number },
    avg: avg as number,
    count: count as number,
    score: score as number,
    mine,
  };
}

function parseRate(v: unknown): RateRes | null {
  if (!isObj(v)) return null;
  const { id, avg, count, score, mine } = v;
  if (typeof id !== "string" || !isNum(avg) || !isNum(count) || !isNum(score)) return null;
  if (!isStars(mine)) return null;
  return { id, avg, count, score, mine };
}

function parsePublish(v: unknown): PublishRes | null {
  if (!isObj(v)) return null;
  const { id, existed } = v;
  if (typeof id !== "string" || !ID.test(id) || typeof existed !== "boolean") return null;
  return { id, existed };
}

async function body(res: Response): Promise<unknown> {
  try {
    return (await res.json()) as unknown;
  } catch {
    return null;
  }
}

export type GetResult = { ok: true; bowl: BowlRes } | { ok: false; reason: "not_found" | "failed" };

// A bowl read once is kept for this page, so Back to it paints without a second request. The w16
// fixture primes it too, so the fixture never calls the API.
const cache = new Map<string, BowlRes>();

export function primeBowl(bowl: BowlRes): void {
  cache.set(bowl.id, bowl);
}

export function cachedBowl(id: string): BowlRes | undefined {
  return cache.get(id);
}

export async function getBowl(id: string, d: CommunityDeps = browserDeps()): Promise<GetResult> {
  if (!ID.test(id)) return { ok: false, reason: "not_found" };
  let res: Response;
  try {
    res = await d.fetch(`/api/bowls/${id}`, { headers: { [HEADERS.anonId]: anonId(d) } });
  } catch {
    return { ok: false, reason: "failed" };
  }
  if (res.status === 404) return { ok: false, reason: "not_found" };
  if (!res.ok) return { ok: false, reason: "failed" };
  const bowl = parseBowl(await body(res));
  if (!bowl) return { ok: false, reason: "failed" };
  cache.set(id, bowl);
  return { ok: true, bowl };
}

export async function publishBowl(
  code: string,
  d: CommunityDeps = browserDeps(),
): Promise<PublishRes | null> {
  const turnstile = await d.token("publish", code);
  if (!turnstile) return null;
  const payload: PublishBody = { code, turnstile };
  try {
    const res = await d.fetch("/api/bowls", {
      method: "POST",
      headers: { "Content-Type": "application/json", [HEADERS.anonId]: anonId(d) },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return parsePublish(await body(res));
  } catch {
    return null;
  }
}

export async function rateBowl(
  id: string,
  stars: Stars,
  d: CommunityDeps = browserDeps(),
): Promise<RateRes | null> {
  const turnstile = await d.token("rate", id);
  if (!turnstile) return null;
  const payload: RateBody = { stars, turnstile };
  try {
    const res = await d.fetch(`/api/bowls/${id}/rating`, {
      method: "POST",
      headers: { "Content-Type": "application/json", [HEADERS.anonId]: anonId(d) },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const out = parseRate(await body(res));
    if (!out) return null;
    const held = cache.get(id);
    if (held) cache.set(id, { ...held, avg: out.avg, count: out.count, score: out.score, mine: out.mine });
    return out;
  } catch {
    return null;
  }
}
