import type { Page, Route } from "@playwright/test";
import type { FeedItem, FeedRes } from "../../src/contracts/api.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import { encode } from "../../src/lib/codec.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import { expect, test, uniqueBowl, watchErrors } from "./support/community.ts";

// T52: the Slop Feed (W15) in a real browser. Since T02b these run against the real Worker and its
// migrated local D1, as their own clients with bowls they post (tests/e2e/support/community.ts).
// The database outlives a run and other tests post at the same time, so no test counts on what
// else is in the feed. Paging keeps a stub: an exact 25-bowl, two-page list needs a database no
// other test writes to. Scripts are strings, since the e2e tsconfig has no DOM lib.
const overflowX = "document.documentElement.scrollWidth - document.documentElement.clientWidth";

/**
 * Opens the feed until it shows a card. The Worker keeps each feed answer for 60 s per query
 * (T50), so a bowl posted just now can wait out an older empty answer.
 */
async function openFeedWithCards(page: Page): Promise<void> {
  await expect(async () => {
    await page.goto("/feed");
    await expect(page.locator("[data-feed-card]").first()).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 100_000, intervals: [2_000, 5_000, 10_000] });
}

function item(n: number): FeedItem {
  const a = ARCHETYPES[n % ARCHETYPES.length];
  if (!a) throw new Error("no archetype");
  const d = deriveBowl(a.bowl);
  return {
    id: `bowl${String(n).padStart(3, "0")}`,
    code: encode(a.bowl),
    name: `${d.name} ${String(n)}`,
    family: d.family,
    diet: d.diet,
    allergens: d.allergens,
    macros: {
      kcal: Math.round(d.macros.kcal),
      protein: Math.round(d.macros.protein),
      carbs: Math.round(d.macros.carbs),
      fat: Math.round(d.macros.fat),
    },
    avg: 4.2,
    count: 7,
    score: 3.9,
  };
}

const PAGE_ONE = Array.from({ length: 20 }, (_, i) => item(i + 1));
const PAGE_TWO = Array.from({ length: 5 }, (_, i) => item(i + 21));

async function stubApi(page: Page): Promise<URLSearchParams[]> {
  const seen: URLSearchParams[] = [];
  const reply = (route: Route, body: FeedRes) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify(body) });
  await page.route("**/api/bowls?*", (route) => {
    const q = new URL(route.request().url()).searchParams;
    seen.push(q);
    return reply(
      route,
      q.get("cursor") === "page2"
        ? { items: PAGE_TWO, cursor: null }
        : { items: PAGE_ONE, cursor: "page2" },
    );
  });
  await page.route("**/api/leaderboard?*", (route) =>
    reply(route, { items: PAGE_ONE.slice(0, 10), cursor: null }),
  );
  return seen;
}

test("sorts, the Top window and family chips each ask the API again", async ({
  page,
  community,
}) => {
  const errors = watchErrors(page);
  // A Beef bowl, so the Beef leaderboard has a row to show.
  await community.publish(uniqueBowl("beef"));
  const seen: URLSearchParams[] = [];
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (url.pathname === "/api/bowls" && req.method() === "GET") seen.push(url.searchParams);
  });
  await page.goto("/feed");
  await expect(page.getByTestId("feed-status")).toHaveText(/^(\d+ bowls?|No bowls here yet)$/);
  expect(seen.at(-1)?.get("sort")).toBe("top");
  expect(seen.at(-1)?.get("window")).toBe("week");

  await page.getByTestId("feed-window-all").click();
  await expect.poll(() => seen.at(-1)?.get("window")).toBe("all");

  await page.getByTestId("feed-sort-protein").click();
  await expect.poll(() => seen.at(-1)?.get("sort")).toBe("protein");
  await expect(page.getByTestId("feed-window-week")).toHaveCount(0);

  await page.getByTestId("feed-family-beef").click();
  await expect.poll(() => seen.at(-1)?.get("family")).toBe("beef");
  await expect(page.getByTestId("feed-board")).toContainText("Top Beef bowls this week");

  await page.getByTestId("feed-filters-open").click();
  await page.getByTestId("feed-filters-free-sesame").click();
  await expect.poll(() => seen.at(-1)?.get("freeOf")).toBe("sesame");
  await page.getByTestId("feed-filters-done").click();
  await expect(page.getByTestId("feed-filters-open")).toHaveText("Filters · 1");

  expect(await page.evaluate(overflowX)).toBe(0);
  expect(errors).toEqual([]);
});

test("the next page loads with the cursor and the list ends cleanly", async ({ page }) => {
  const seen = await stubApi(page);
  await page.goto("/feed");
  await expect(page.getByTestId("feed-card-bowl020")).toHaveCount(1);
  // Scrolling near the end loads the next page on its own; "Load more" is the fallback.
  const more = page.getByTestId("feed-more");
  await more.scrollIntoViewIfNeeded();
  const last = page.getByTestId("feed-card-bowl025");
  await last.waitFor({ state: "attached", timeout: 3000 }).catch(async () => {
    await more.click();
  });
  await expect(last).toHaveCount(1);
  expect(seen.some((q) => q.get("cursor") === "page2")).toBe(true);
  await expect(page.getByTestId("feed-end")).toBeVisible();
  await expect(page.locator("[data-feed-card]")).toHaveCount(25);
});

test("a card opens its bowl page from the keyboard", async ({ page, community }) => {
  await community.publish(uniqueBowl());
  await openFeedWithCards(page);
  const link = page.locator('[data-testid^="feed-card-link-"]').first();
  const id = ((await link.getAttribute("data-testid")) ?? "").replace("feed-card-link-", "");
  await link.focus();
  await expect(link).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/b/${id}$`));
});

test("with reduced motion, cards show at once with no movement", async ({ page, community }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await community.publish(uniqueBowl());
  await openFeedWithCards(page);
  // The reduced branch only fades, so the entrance never sets a transform on a card.
  const moved = await page.evaluate(
    "[...document.querySelectorAll('[data-feed-card]')].some((el) => el.style.transform !== '')",
  );
  expect(moved).toBe(false);
});
