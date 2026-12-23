import { expect, test } from "@playwright/test";

// T41: the archetype pages end to end (spec Goals 18; W13). The e2e server's build skips the
// postbuild prerender, so /bowls/<slug> comes through the SPA fallback here; the prerendered HTML
// is covered by tests/unit/prerender-postbuild.test.ts.
const LOADED = { timeout: 15_000 };
const overflowX = "document.documentElement.scrollWidth - document.documentElement.clientWidth";

test("every landing link opens its recipe page", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/");
  await expect(page.getByTestId("page-landing")).toBeVisible(LOADED);
  const links = page.locator('[data-testid^="landing-bowl-"]');
  await expect(links).toHaveCount(12);
  const targets: { href: string; name: string }[] = [];
  for (const link of await links.all()) {
    targets.push({
      href: (await link.getAttribute("href")) ?? "",
      name: (await link.textContent()) ?? "",
    });
  }

  // One in-app click, then each link's URL loaded directly (a fresh landing per link is slow).
  const [first] = targets;
  await links.first().click();
  await expect(page).toHaveURL(first?.href ?? "");
  await expect(page.getByTestId("archetype-title")).toHaveText(first?.name ?? "", LOADED);

  for (const { href, name } of targets) {
    await page.goto(href);
    await expect(page.getByTestId("archetype-title")).toHaveText(name, LOADED);
    expect(await page.evaluate(overflowX)).toBe(0);
  }
  expect(errors).toEqual([]);
});

test("a direct visit shows the recipe, and Build this bowl lands on its Reveal", async ({
  page,
}) => {
  await page.goto("/bowls/teriyaki-salmon");
  await expect(page.getByTestId("archetype-title")).toBeVisible(LOADED);
  await expect(page).toHaveTitle(/slop bowl recipe/);
  await expect(page.getByTestId("archetype-ingredients").getByRole("listitem")).not.toHaveCount(0);
  await page.getByTestId("archetype-build").click();
  await expect(page).toHaveURL("/build");
  await expect(page.getByTestId("reveal")).toBeVisible(LOADED);
});

test("More bowls moves between recipes and Back returns", async ({ page }) => {
  await page.goto("/bowls/taco");
  await expect(page.getByTestId("archetype-title")).toHaveText("Taco", LOADED);
  const next = page.getByTestId("archetype-more").getByRole("link").first();
  const href = (await next.getAttribute("href")) ?? "";
  await next.click();
  await expect(page).toHaveURL(href);
  await expect(page.getByTestId("archetype-title")).not.toHaveText("Taco");
  await page.goBack();
  await expect(page.getByTestId("archetype-title")).toHaveText("Taco");
});

test("wrapped tags stay in close rows beside a long recipe", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.goto("/bowls/gochujang-beef");
  const diet = page.getByTestId("archetype-diet");
  await expect(diet).toBeVisible(LOADED);
  const first = await diet.boundingBox();
  const last = await page.getByTestId("archetype-legend").boundingBox();
  if (!first || !last) throw new Error("the tags are not drawn");
  // This bowl's tags take two rows, so the last one sits below the first.
  expect(last.y).toBeGreaterThan(first.y + first.height / 2);
  expect(last.y - (first.y + first.height)).toBeLessThan(24);
});
