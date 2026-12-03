import { expect, test, type Page } from "@playwright/test";

// T23: filters persist across a reload, and the w04 and w05-filtered fixtures render at every width
// with no sideways scroll and no console errors.
function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function openFixture(page: Page, id: string) {
  await page.goto(`/dev/fixture/${id}`);
  await expect(page.getByTestId("fixture-root")).toHaveAttribute("data-fixture-ready", "true");
}

test("filters chosen in the bar survive a reload", async ({ page }) => {
  await openFixture(page, "primitives");
  await page.getByTestId("filterbar-diet-vegan").click();
  await page.getByTestId("filterbar-free-sesame").click();
  await page.reload();
  await expect(page.getByTestId("fixture-root")).toHaveAttribute("data-fixture-ready", "true");
  await expect(page.getByTestId("filterbar-diet-vegan")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("filterbar-free-sesame")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("filters-empty-clear").click();
  await page.reload();
  await expect(page.getByTestId("filterbar-diet-all")).toHaveAttribute("aria-pressed", "true");
});

for (const id of ["w04", "w05-filtered"]) {
  for (const width of [375, 768, 1280]) {
    test(`${id} renders at ${String(width)} wide with no sideways scroll`, async ({ page }) => {
      const errors = trackErrors(page);
      await page.setViewportSize({
        width,
        height: width === 1280 ? 800 : width === 768 ? 1024 : 812,
      });
      await openFixture(page, id);
      if (id === "w04") {
        await expect(page.getByRole("dialog", { name: "Filters" })).toBeVisible();
        await expect(page.getByTestId("filters-conflict-chicken-thigh")).toBeVisible();
      } else {
        await expect(page.getByTestId("conflict-kimchi")).toBeVisible();
      }
      const overflow = await page.evaluate<number>(
        "document.documentElement.scrollWidth - document.documentElement.clientWidth",
      );
      expect(overflow).toBe(0);
      expect(errors).toEqual([]);
      // PR evidence only; not a visual baseline.
      await page.screenshot({ path: test.info().outputPath(`${id}-${String(width)}.png`) });
    });
  }
}

test("w04: removing a filtered item keeps focus in the sheet and Esc closes it", async ({
  page,
}) => {
  await openFixture(page, "w04");
  await page.getByTestId("filters-conflict-remove-chicken-thigh").click();
  await expect(page.getByTestId("filters-conflict-chicken-thigh")).toHaveCount(0);
  await expect(page.getByTestId("filters-show")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("sheet-filters")).toHaveCount(0);
});

test("w04: the Show button stays on screen on a 375 x 812 phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openFixture(page, "w04");
  await expect(page.getByTestId("filters-conflict-s-tahini")).toBeVisible();
  await expect(page.getByTestId("filters-show")).toBeInViewport({ ratio: 1 });
});
