import { expect, test } from "@playwright/test";

// T71: React builds the hero before it puts it on the page, so its art can load before the layer
// listens. The stand-in shapes must not stay behind art that is there. Scripts are strings, since
// the e2e tsconfig has no DOM lib.
const SHOWN = `[...document.querySelectorAll('[data-part="fallback"]')].filter((e) => e.getAttribute("opacity") === "1").length`;

test("the landing hero shows no stand-in shapes once its art is there", async ({ page }) => {
  for (const load of ["cold", "warm"]) {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator('[data-part="portion-image"]').first()).toBeVisible();
    // Past the 300 ms after which slow art gets its stand-in.
    await page.waitForTimeout(800);
    expect(await page.evaluate<number>(SHOWN), load).toBe(0);
  }
});

test("a blocked topping shows its stand-in, and the rest of the hero does not", async ({
  page,
}) => {
  // The first topping the hero asks for is the one that stays missing.
  let blocked = "";
  await page.route(/-portion.*\.webp$/, async (route) => {
    blocked ||= route.request().url();
    if (route.request().url() === blocked) await route.abort();
    else await route.continue();
  });
  await page.goto("/");
  await expect.poll(() => page.evaluate<number>(SHOWN)).toBe(1);
  await page.waitForTimeout(800);
  expect(await page.evaluate<number>(SHOWN)).toBe(1);
});
