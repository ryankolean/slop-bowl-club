import { expect, test, type Page } from "@playwright/test";

// T28: the Reveal fixtures (w07, w07-shared, w08, d02) render through the gallery harness until
// T30 mounts the Reveal in the builder. Strings in evaluate, since the e2e tsconfig has no DOM lib.
async function open(page: Page, id: string, width: number, height: number): Promise<string[]> {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width, height });
  await page.goto(`/dev/fixture/${id}`);
  await expect(page.getByTestId("fixture-root")).toHaveAttribute("data-fixture-ready", "true");
  await expect(page.getByTestId("reveal")).toBeVisible();
  return errors;
}

const overflowX = "document.documentElement.scrollWidth - document.documentElement.clientWidth";

for (const [id, width, height] of [
  ["w07", 375, 812],
  ["w07-shared", 375, 812],
  ["w08", 375, 812],
  ["w07", 768, 1024],
  ["d02", 1280, 800],
] as const) {
  test(`${id} reveal at ${width} wide has no sideways scroll or console errors`, async ({
    page,
  }) => {
    const errors = await open(page, id, width, height);
    await expect(page.getByTestId("reveal-name")).toBeFocused();
    expect(await page.evaluate<number>(overflowX)).toBe(0);
    expect(errors).toEqual([]);
  });
}

test("the desktop reveal fits both panes in 1280 x 800 without scrolling", async ({ page }) => {
  await open(page, "d02", 1280, 800);
  const fit = await page.evaluate<{ recipe: number; hero: number; bottom: number }>(`(() => {
    const recipe = document.querySelector('[data-testid="reveal-recipe"]');
    const hero = document.querySelector('[data-testid="reveal-art"]').parentElement;
    return {
      recipe: recipe.scrollHeight - recipe.clientHeight,
      hero: hero.scrollHeight - hero.clientHeight,
      bottom: document.querySelector('[data-testid="grocery"]').getBoundingClientRect().bottom,
    };
  })()`);
  expect(fit.recipe).toBe(0);
  expect(fit.hero).toBe(0);
  expect(fit.bottom).toBeLessThanOrEqual(800);
  const art = await page.getByTestId("reveal-art").boundingBox();
  const recipe = await page.getByTestId("reveal-recipe").boundingBox();
  expect(art && recipe && art.x + art.width <= recipe.x).toBe(true);
  for (const testId of [
    "reveal-share-image",
    "servings",
    "macros",
    "grocery",
    "reveal-start-over",
  ]) {
    await expect(page.getByTestId(testId)).toBeInViewport({ ratio: 0.99 });
  }
});

test("a shared bowl leads with Remix and keeps Share image secondary", async ({ page }) => {
  await open(page, "w07-shared", 375, 812);
  await expect(page.getByTestId("reveal-eyebrow")).toHaveText("Someone's slop bowl");
  await expect(page.getByTestId("reveal-remix")).toHaveAttribute("data-primary", "true");
  await expect(page.getByTestId("reveal-share-image")).toHaveAttribute("data-primary", "false");
  await page.getByTestId("reveal-remix").click();
  await expect(page.getByTestId("reveal-eyebrow")).toHaveCount(0);
  await expect(page.getByTestId("reveal-share-image")).toHaveAttribute("data-primary", "true");
});

test("servings scale the recipe and the grocery list from the keyboard", async ({ page }) => {
  await open(page, "w08", 375, 812);
  await expect(page.getByTestId("recipe-line-rice-jasmine")).toContainText("150 g");
  await page.getByTestId("servings-more").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("servings-value")).toHaveText("2 servings");
  await expect(page.getByTestId("recipe-line-rice-jasmine")).toContainText("300 g");
  await expect(page.getByTestId("grocery-title")).toHaveText("Grocery list · 2 servings");
  await expect(page.getByTestId("macros-servings")).toContainText("2 servings =");
});

test("w08: focusing the name on mount keeps the recipe scrolled into view", async ({ page }) => {
  await open(page, "w08", 375, 812);
  await expect(page.getByTestId("reveal-name")).toBeFocused();
  expect(
    await page.evaluate<number>(`document.querySelector('[data-testid="reveal"]').scrollTop`),
  ).toBeGreaterThan(0);
  for (const testId of ["reveal-bar", "servings", "recipe-bowl", "macros"]) {
    await expect(page.getByTestId(testId)).toBeInViewport();
  }
});
