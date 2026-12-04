import { expect, test, type Page } from "@playwright/test";

// T38: the landing end to end (spec Goals 10, Reduced motion, Performance budget; W01, D03).
// Strings in evaluate, since the e2e tsconfig has no DOM lib.
// The hero waits for its photos before it starts, which a loaded dev server can stretch.
const LOADED = { timeout: 15_000 };
const overflowX = "document.documentElement.scrollWidth - document.documentElement.clientWidth";

// Records every LCP candidate from the first paint on: whether the browser reports LCP at all, and
// for each candidate whether it sits inside the hero.
const RECORD_LCP = `(() => {
  const w = window;
  w.__lcp = { supported: false, entries: [] };
  if (!w.PerformanceObserver || !PerformanceObserver.supportedEntryTypes.includes("largest-contentful-paint")) return;
  w.__lcp.supported = true;
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      const el = e.element;
      w.__lcp.entries.push({
        testid: el && el.closest("[data-testid]") ? el.closest("[data-testid]").getAttribute("data-testid") : null,
        inHero: Boolean(el && el.closest('[data-testid="hero"]')),
        tag: el ? el.tagName : null,
      });
    }
  }).observe({ type: "largest-contentful-paint", buffered: true });
})()`;

type Lcp = {
  supported: boolean;
  entries: { testid: string | null; inHero: boolean; tag: string | null }[];
};

/** Opens the landing and waits for its lazy page chunk. */
async function open(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("page-landing")).toBeVisible(LOADED);
}

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test("the hero builds itself and is never the LCP element", async ({ page }) => {
  const errors = watch(page);
  await page.addInitScript(RECORD_LCP);
  await open(page);
  await expect(page.getByTestId("landing-title")).toBeVisible();
  const hero = page.getByTestId("hero");
  await expect(hero).toHaveAttribute("data-state", "playing", LOADED);
  await expect(page.getByTestId("hero-skip")).toBeVisible();
  // About 3 s, then done on its own, Skip gone.
  await expect(hero).toHaveAttribute("data-state", "done", { timeout: 6000 });
  await expect(page.getByTestId("hero-skip")).toBeHidden();
  await expect(page.getByTestId("hero-bowl")).toHaveCSS("opacity", "1");

  const lcp = await page.evaluate<Lcp>("window.__lcp");
  // WebKit does not report LCP; Chromium (the Lighthouse engine) does, and must pass.
  if (lcp.supported) {
    expect(lcp.entries.length).toBeGreaterThan(0);
    expect(lcp.entries.filter((e) => e.inHero)).toEqual([]);
    expect(lcp.entries.at(-1)?.testid).toMatch(/^(landing-|page-landing)/);
  }
  expect(errors).toEqual([]);
});

test("Skip and a tap on empty space finish the hero, and buttons never do", async ({ page }) => {
  await open(page);
  const hero = page.getByTestId("hero");
  await expect(hero).toHaveAttribute("data-state", "playing", LOADED);
  await page.getByTestId("hero-skip").click();
  await expect(hero).toHaveAttribute("data-state", "done");
  await expect(page.getByTestId("hero-bowl")).toHaveCSS("opacity", "1");
  await expect(page.getByTestId("landing-build")).toBeFocused();

  await page.reload();
  await expect(page.getByTestId("page-landing")).toBeVisible(LOADED);
  await expect(hero).toHaveAttribute("data-state", "playing", LOADED);
  await page.getByTestId("landing-title").click();
  await expect(hero).toHaveAttribute("data-state", "done");
});

test("reduced motion shows the finished bowl with no Skip", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const hero = page.getByTestId("hero");
  await expect(hero).toHaveAttribute("data-state", "done", LOADED);
  await expect(page.getByTestId("hero-skip")).toBeHidden();
  await expect(page.getByTestId("hero-bowl")).toHaveCSS("opacity", "1");
});

test("Surprise me lands on the Reveal", async ({ page }) => {
  await open(page);
  await page.getByTestId("landing-surprise").click();
  await expect(page).toHaveURL(/\/build$/);
  await expect(page.getByTestId("reveal-name")).toBeVisible();
});

test("links the 12 archetype pages and About, with no sideways scroll at 375", async ({ page }) => {
  await open(page);
  await expect(page.locator('[data-testid^="landing-bowl-"]')).toHaveCount(12);
  await expect(page.getByTestId("landing-bowl-hot-honey")).toHaveAttribute(
    "href",
    "/bowls/hot-honey",
  );
  await expect(page.locator("footer").getByTestId("landing-about")).toHaveAttribute(
    "href",
    "/about",
  );
  expect(await page.evaluate(overflowX)).toBe(0);
});
