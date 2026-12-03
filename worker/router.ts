// Hand-rolled router: one static table holding every route in the spec's API table. M2 handlers
// live in worker/m2/* (owned by T48 to T51), so those tasks never edit this file.
import type { Health } from "../src/contracts/api.ts";
import { ART_VERSION } from "../src/art/version.ts";
import { seedImage } from "./api/admin-img.ts";
import { postEvents } from "./api/events.ts";
import { deleteImage, getImage, headImage, putImage } from "./api/img.ts";
import { getStats } from "./api/stats.ts";
import type { Env } from "./env.ts";
import { apiError, json } from "./headers.ts";
import { rewriteShareMeta, shareMeta } from "./meta.ts";
import { deleteBowl, getBowl, publishBowl } from "./m2/bowls.ts";
import { leaderboard, listBowls } from "./m2/feed.ts";
import { publishedShell } from "./m2/published-meta.ts";
import { rateBowl } from "./m2/ratings.ts";
import { quotaLevel } from "./quota.ts";
import { turnstileMode } from "./turnstile.ts";

export type Params = Record<string, string>;
export type Handler = (
  request: Request,
  env: Env,
  params: Params,
  ctx: ExecutionContext,
) => Response | Promise<Response>;

type Route = { method: string; pattern: RegExp; handler: Handler };

async function health(_request: Request, env: Env): Promise<Response> {
  const turnstile = turnstileMode(env);
  const ping = async (db: D1Database | undefined): Promise<unknown> => {
    if (!db) throw new Error("No image store bound");
    return db.prepare("SELECT 1").first();
  };
  // Reachability of both databases and the quota row, in parallel (two databases cannot share a
  // batch).
  const [reach, level] = await Promise.allSettled([
    Promise.all([ping(env.DB), ping(env.IMAGES_DB)]),
    quotaLevel(env),
  ]);
  let storage: Health["storage"] = reach.status === "fulfilled" ? "ok" : "error";
  let quota: Health["quota"] = "ok";
  if (level.status === "fulfilled") quota = level.value;
  // Deploys apply migrations before the Worker, so a missing schema is an error there. Locally it
  // only means `npm run db:migrate:local` has not run, and `wrangler dev` must still come up.
  else if (env.ENVIRONMENT !== "local") storage = "error";
  const ok = storage === "ok" && !(env.ENVIRONMENT === "production" && turnstile === "test");
  const body: Health = {
    ok,
    storage,
    turnstile,
    quota,
    artVersion: ART_VERSION,
    env: env.ENVIRONMENT,
  };
  return json(body, ok ? 200 : 503);
}

// The SPA shell for a share link, with the bowl's share meta (worker/meta.ts).
async function shareShell(request: Request, env: Env, params: Params): Promise<Response> {
  const shell = await env.ASSETS.fetch(new Request(new URL("/", request.url)));
  const meta = shareMeta(params["code"] ?? "", env.SITE_ORIGIN);
  const res = new Response(rewriteShareMeta(shell, meta).body, shell);
  res.headers.set("x-robots-tag", "noindex");
  return res;
}

const seed: Handler = (request, env, params) => seedImage(request, env, params["key"] ?? "");

const IMG = /^\/img\/v(?<ver>[^/]+)\/(?<code>[^/]+)\.jpg$/;
const API_IMG = /^\/api\/img\/v(?<ver>[^/]+)\/(?<code>[^/]+)$/;
const BOWL = /^\/api\/bowls\/(?<id>[^/]+)$/;

const ROUTES: Route[] = [
  { method: "GET", pattern: /^\/api\/health$/, handler: health },
  { method: "PUT", pattern: /^\/api\/admin\/img\/(?<key>.+)$/, handler: seed },
  { method: "GET", pattern: /^\/s\/(?<code>[^/]+)$/, handler: shareShell },
  // T33: image cache API.
  { method: "GET", pattern: IMG, handler: getImage },
  { method: "HEAD", pattern: IMG, handler: headImage },
  { method: "PUT", pattern: API_IMG, handler: putImage },
  { method: "DELETE", pattern: API_IMG, handler: deleteImage },
  // T34: events and stats.
  { method: "POST", pattern: /^\/api\/events$/, handler: postEvents },
  { method: "GET", pattern: /^\/api\/stats$/, handler: getStats },
  // M2.
  { method: "POST", pattern: /^\/api\/bowls$/, handler: publishBowl },
  { method: "GET", pattern: /^\/api\/bowls$/, handler: listBowls },
  { method: "GET", pattern: BOWL, handler: getBowl },
  { method: "DELETE", pattern: BOWL, handler: deleteBowl },
  { method: "POST", pattern: /^\/api\/bowls\/(?<id>[^/]+)\/rating$/, handler: rateBowl },
  { method: "GET", pattern: /^\/api\/leaderboard$/, handler: leaderboard },
  { method: "GET", pattern: /^\/b\/(?<id>[^/]+)$/, handler: publishedShell },
];

export async function route(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const { pathname } = new URL(request.url);
  const matches: { route: Route; params: Params }[] = [];
  for (const r of ROUTES) {
    const m = r.pattern.exec(pathname);
    if (m) matches.push({ route: r, params: { ...m.groups } });
  }
  // HEAD falls back to the GET handler unless the route declares its own HEAD.
  const hit =
    matches.find((m) => m.route.method === request.method) ??
    (request.method === "HEAD" ? matches.find((m) => m.route.method === "GET") : undefined);
  if (hit) return hit.route.handler(request, env, hit.params, ctx);
  if (matches.length > 0) {
    const allow = [...new Set(matches.map((m) => m.route.method))].join(", ");
    return apiError(405, "bad_request", `Use ${allow}.`, { allow });
  }
  if (pathname.startsWith("/api/")) return apiError(404, "not_found", "Unknown endpoint.");
  return env.ASSETS.fetch(request);
}
