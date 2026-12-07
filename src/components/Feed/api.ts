// The feed's side of C11: `GET /api/bowls` and `GET /api/leaderboard` (T50). Queries are built
// from the contract's FeedQuery, and every response is checked at the boundary, so a bad body
// becomes the error state instead of a broken card.
import type { FeedItem, FeedQuery, FeedRes } from "../../contracts/api.ts";
import { ALLERGENS, PROTEIN_FAMILIES } from "../../contracts/constants.ts";
import type { Allergen, Diet, ProteinFamily } from "../../contracts/domain.ts";

export type FeedWindow = FeedQuery["window"];

/** The query string for `GET /api/bowls`; the window is sent only for Top, the one sort it ranks. */
export function feedQueryString(q: FeedQuery): string {
  const p = new URLSearchParams();
  p.set("sort", q.sort);
  if (q.sort === "top") p.set("window", q.window);
  if (q.family) p.set("family", q.family);
  if (q.diet) p.set("diet", q.diet);
  const freeOf = ALLERGENS.filter((a) => q.freeOf?.includes(a));
  if (freeOf.length > 0) p.set("freeOf", freeOf.join(","));
  if (q.cursor) p.set("cursor", q.cursor);
  return p.toString();
}

/** The query string for `GET /api/leaderboard`. */
export function boardQueryString(family: ProteinFamily, window: FeedWindow): string {
  return new URLSearchParams({ family, window }).toString();
}

const DIETS: readonly Diet[] = ["vegan", "vegetarian", "omni"];

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

function isItem(x: unknown): x is FeedItem {
  if (!isObject(x)) return false;
  const m = x["macros"];
  return (
    typeof x["id"] === "string" &&
    x["id"] !== "" &&
    typeof x["code"] === "string" &&
    typeof x["name"] === "string" &&
    (PROTEIN_FAMILIES as readonly unknown[]).includes(x["family"]) &&
    (DIETS as readonly unknown[]).includes(x["diet"]) &&
    Array.isArray(x["allergens"]) &&
    x["allergens"].every((a: unknown) =>
      (ALLERGENS as readonly unknown[]).includes(a as Allergen),
    ) &&
    isObject(m) &&
    isNum(m["kcal"]) &&
    isNum(m["protein"]) &&
    isNum(m["carbs"]) &&
    isNum(m["fat"]) &&
    isNum(x["avg"]) &&
    isNum(x["count"]) &&
    isNum(x["score"])
  );
}

export function isFeedRes(x: unknown): x is FeedRes {
  if (!isObject(x)) return false;
  const cursor = x["cursor"];
  return (
    Array.isArray(x["items"]) &&
    x["items"].every(isItem) &&
    (cursor === null || (typeof cursor === "string" && cursor !== ""))
  );
}

export class FeedError extends Error {
  constructor(readonly status: number) {
    super(`feed request failed (${String(status)})`);
  }
}

async function getJson(path: string, signal?: AbortSignal): Promise<FeedRes> {
  const res = await fetch(path, {
    headers: { accept: "application/json" },
    signal: signal ?? null,
  });
  if (!res.ok) throw new FeedError(res.status);
  const body: unknown = await res.json();
  if (!isFeedRes(body)) throw new FeedError(0);
  return body;
}

// The w15 fixtures have no API data (C9 fixtures carry app state only), so on those routes the feed
// reads sample items in memory. VITE_FIXTURES is a build-time constant: production drops this.
const FIXTURE_FEED = /^\/dev\/fixture\/w15(?:-[a-z0-9]+)*\/?$/;

export function onFeedFixture(): boolean {
  return (
    import.meta.env.VITE_FIXTURES === true &&
    typeof location !== "undefined" &&
    FIXTURE_FEED.test(location.pathname)
  );
}

export async function loadFeed(q: FeedQuery, signal?: AbortSignal): Promise<FeedRes> {
  if (import.meta.env.VITE_FIXTURES === true && onFeedFixture())
    return (await import("./fixtureFeed.ts")).fixtureFeed(q);
  return getJson(`/api/bowls?${feedQueryString(q)}`, signal);
}

export async function loadBoard(
  family: ProteinFamily,
  window: FeedWindow,
  signal?: AbortSignal,
): Promise<FeedRes> {
  if (import.meta.env.VITE_FIXTURES === true && onFeedFixture())
    return (await import("./fixtureFeed.ts")).fixtureBoard(family);
  return getJson(`/api/leaderboard?${boardQueryString(family, window)}`, signal);
}
