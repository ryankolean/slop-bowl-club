// GET /b/:id (spec, Sharing > Link previews; API table): the SPA shell with the published bowl's
// share meta. The same tags as a /s/ link, plus the rating in og:description. One D1 read; an
// unknown or malformed id, or any read failure, keeps the shell's default tags, so the page always
// loads and no request text reaches the HTML.
import type { Env } from "../env.ts";
import { rewriteShareMeta, shareMeta, type ShareMeta } from "../meta.ts";
import type { Handler } from "../router.ts";

const ID = /^[A-Za-z0-9_-]{11}$/;

type Row = { code: string; rating_sum: number; rating_count: number };

export function ratingLine(sum: number, count: number): string {
  if (count <= 0) return "No spoons yet.";
  const avg = (Math.round((sum / count) * 10) / 10).toFixed(1);
  return `Rated ${avg} of 5 spoons from ${String(count)} ${count === 1 ? "rating" : "ratings"}.`;
}

async function publishedMeta(env: Env, id: string): Promise<ShareMeta | null> {
  if (!ID.test(id)) return null;
  let row: Row | null;
  try {
    row = await env.DB.prepare("SELECT code, rating_sum, rating_count FROM bowls WHERE id = ?1")
      .bind(id)
      .first<Row>();
  } catch {
    return null;
  }
  if (!row) return null;
  const meta = shareMeta(row.code, env.SITE_ORIGIN);
  if (!meta) return null;
  return {
    ...meta,
    description: `${meta.description} ${ratingLine(row.rating_sum, row.rating_count)}`,
  };
}

export const publishedShell: Handler = async (request, env, params) => {
  const shell = await env.ASSETS.fetch(new Request(new URL("/", request.url)));
  const meta = await publishedMeta(env, params["id"] ?? "");
  const res = new Response(rewriteShareMeta(shell, meta).body, shell);
  // The rating changes with every vote, so a crawler should not keep an old copy for long.
  res.headers.set("cache-control", "no-store");
  res.headers.set("x-robots-tag", "noindex");
  return res;
};
