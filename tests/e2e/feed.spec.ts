import { expect, test, type Page, type Route } from "@playwright/test";
import type { FeedItem, FeedRes } from "../../src/contracts/api.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import { encode } from "../../src/lib/codec.ts";
import { deriveBowl } from "../../src/lib/derive.ts";

// T52: the Slop Feed (W15) in a real browser. The e2e Worker runs without migrated D1 tables (see
// tests/e2e/share/server.ts), so the two feed routes answer here to the C11 FeedRes shape; the
// Worker side is covered in tests/worker/feed.test.ts. Scripts are strings, since the e2e tsconfig
// has no DOM lib.
const overflowX = "document.documentElement.scrollWidth - document.documentElement.clientWidth";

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
  // No stored previews: every card keeps its browser render.
  await page.route("**/img/**", (route) => route.fulfill({ status: 404, body: "" }));
  return seen;
}

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test("sorts, the Top window and family chips each ask the API again", async ({ page }) => {
  const errors = watch(page);
  const seen = await stubApi(page);
  await page.goto("/feed");
  await expect(page.getByTestId("feed-card-bowl001")).toBeVisible();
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
  // Near the end of the list it loads on its own; "Load more" is the fallback either way.
  const more = page.getByTestId("feed-more");
  if (await more.isVisible()) await more.click().catch(() => undefined);
  await expect(page.getByTestId("feed-card-bowl025")).toHaveCount(1);
  expect(seen.some((q) => q.get("cursor") === "page2")).toBe(true);
  await expect(page.getByTestId("feed-end")).toBeVisible();
  await expect(page.locator("[data-feed-card]")).toHaveCount(25);
});

test("a card opens its bowl page from the keyboard", async ({ page }) => {
  await stubApi(page);
  await page.goto("/feed");
  const link = page.getByTestId("feed-card-link-bowl001");
  await link.focus();
  await expect(link).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/b\/bowl001$/);
});

test("with reduced motion, cards show at once with no movement", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await stubApi(page);
  await page.goto("/feed");
  const card = page.getByTestId("feed-card-bowl001");
  await expect(card).toBeVisible();
  // The reduced branch only fades, so no card is ever translated.
  const moved = await card.evaluate("(el) => getComputedStyle(el).transform");
  expect(moved === "none" || moved === "matrix(1, 0, 0, 1, 0, 0)").toBe(true);
});
