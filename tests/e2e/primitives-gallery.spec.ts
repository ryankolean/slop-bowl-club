import { expect, test } from "@playwright/test";

// Every gallery fixture renders all the harness entries at once, so no entry may move the page or
// take focus on load: a Reveal that focused its name scrolled the gallery past the legend's "?"
// and left the w12-desktop popover off screen.
for (const id of ["primitives", "w12-desktop", "w02-cards", "w05-filtered"]) {
  test(`the ${id} gallery stays at the top on load`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/dev/fixture/${id}`);
    await expect(page.getByTestId("fixture-root")).toHaveAttribute("data-fixture-ready", "true");
    await expect(page.getByTestId("primitives-Reveal")).toBeAttached();
    expect(await page.evaluate<number>("window.scrollY")).toBe(0);
    await expect(page.getByTestId("reveal")).toHaveCount(0);
  });
}

test("the gallery's reveal demo opens on request and takes focus", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/dev/fixture/primitives");
  await expect(page.getByTestId("fixture-root")).toHaveAttribute("data-fixture-ready", "true");
  await page.getByTestId("reveal-demo-open").click();
  await expect(page.getByTestId("reveal")).toBeVisible();
  await expect(page.getByTestId("reveal-name")).toBeFocused();
});
