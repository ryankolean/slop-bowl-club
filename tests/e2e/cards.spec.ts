import { expect, test, type Page } from "@playwright/test";

// T22: ingredient cards, portion control, allergen tags and the legend through their fixtures.
// Each fixture renders with no sideways scroll and no console errors; selection keeps the card
// height; arrow keys move the portion; the legend is a sheet on phones and a popover on desktop.
function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function open(page: Page, id: string): Promise<void> {
  await page.goto(`/dev/fixture/${id}`);
  await expect(page.getByTestId("fixture-root")).toHaveAttribute("data-fixture-ready", "true");
}

const SIZES = [
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];

for (const id of ["w02-cards", "w03", "w12", "w19"]) {
  for (const size of SIZES) {
    test(`${id} fits ${String(size.width)} wide with no console errors`, async ({ page }) => {
      const errors = trackErrors(page);
      await page.setViewportSize(size);
      await open(page, id);
      const overflow = await page.evaluate<number>(
        "document.documentElement.scrollWidth - document.documentElement.clientWidth",
      );
      expect(overflow).toBe(0);
      expect(errors).toEqual([]);
      // PR evidence only; not a visual baseline.
      await page.screenshot({
        path: test.info().outputPath(`${id}-${String(size.width)}.png`),
        fullPage: true,
      });
    });
  }
}

test("selecting a card keeps its height and shows the portion control", async ({ page }) => {
  await open(page, "w02-cards");
  const card = page.getByTestId("card-quinoa");
  const before = await card.boundingBox();
  await page.getByTestId("card-quinoa-body").click();
  await expect(card).toHaveAttribute("data-state", "selected");
  await expect(card.getByRole("radio", { name: "Regular" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  const after = await card.boundingBox();
  expect(after?.height).toBe(before?.height);
});

test("arrow keys move the portion and Tab reaches it from the card", async ({ page }) => {
  await open(page, "w03");
  const card = page.getByTestId("card-chicken-thigh");
  await card.getByRole("radio", { name: "Extra" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(card.getByRole("radio", { name: "Regular" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(card.getByRole("radio", { name: "Regular" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(card.getByRole("radio", { name: "Light" })).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("card-chicken-thigh-body").focus();
  await page.keyboard.press("Tab");
  await expect(card.getByRole("radio", { name: "Light" })).toBeFocused();
});

test("the legend is a bottom sheet on phones and closes with Esc", async ({ page }) => {
  await open(page, "w12");
  const sheet = page.getByRole("dialog", { name: "Allergen tags" });
  await expect(sheet).toBeVisible();
  await expect(page.getByTestId("sheet-legend")).toBeVisible();
  await expect(sheet.locator("[data-legend-row]")).toHaveCount(10);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("sheet-legend")).toHaveCount(0);
});

test("the legend is a popover on desktop and returns focus to its button", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, "w12-desktop");
  await expect(page.getByTestId("popover-legend")).toBeVisible();
  await page.getByTestId("legend-close").click();
  await expect(page.getByTestId("popover-legend")).toHaveCount(0);
  await page.getByTestId("legend-open").click();
  await expect(page.getByTestId("popover-legend")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("legend-open")).toBeFocused();
});
