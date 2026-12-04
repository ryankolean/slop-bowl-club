import { expect, test, type Page } from "@playwright/test";

// T27: the sauce station fixtures (W06 sheet, W17 pad before and after, D01 pane) at every width:
// they render, nothing scrolls sideways, the console stays clean, and the sheet keeps focus inside.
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

const FIXTURES: { id: string; visible: string[] }[] = [
  { id: "w06", visible: ["sauce-station", "sauce-stamp", "sauce-commit"] },
  { id: "w17", visible: ["sauce-summary-0", "sauce-pad-add-second"] },
  { id: "w17-empty", visible: ["sauce-pad-open", "sauce-pad-quick-spicy-mayo"] },
  { id: "d01", visible: ["sauce-station", "sauce-slot-aromatic", "sauce-presets-more"] },
];

for (const { id, visible } of FIXTURES) {
  for (const width of [375, 768, 1280]) {
    test(`${id} renders at ${width} wide with no sideways scroll or console errors`, async ({
      page,
    }) => {
      const errors = trackErrors(page);
      await page.setViewportSize({
        width,
        height: width === 1280 ? 800 : width === 768 ? 1024 : 812,
      });
      await openFixture(page, id);
      for (const t of visible) await expect(page.getByTestId(t)).toBeVisible();
      const overflow = await page.evaluate<number>(
        "document.documentElement.scrollWidth - document.documentElement.clientWidth",
      );
      expect(overflow).toBe(0);
      // The gallery renders every harness; opening the station must not scroll it (see
      // primitives-gallery.spec.ts).
      expect(await page.evaluate<number>("window.scrollY")).toBe(0);
      expect(errors).toEqual([]);
      // PR evidence only; not a visual baseline.
      await page.screenshot({ path: test.info().outputPath(`${id}-${String(width)}.png`) });
    });
  }
}

test("w06 sheet traps focus, enforces the heat limit, and Esc closes it", async ({ page }) => {
  const errors = trackErrors(page);
  await openFixture(page, "w06");
  const dialog = page.getByRole("dialog", { name: "Sauce station" });
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId("sauce-close")).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  await expect(page.getByTestId("sauce-commit")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("sauce-close")).toBeFocused();

  await page.getByTestId("sauce-tab-heat").click();
  await page.getByTestId("sauce-chip-s-gochujang").click();
  await page.getByTestId("sauce-chip-s-chipotle").click();
  await expect(page.getByTestId("sauce-hint")).toHaveText("The heat slot is full");
  await expect(page.getByTestId("sauce-chip-s-chipotle")).toHaveAttribute("aria-pressed", "false");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(errors).toEqual([]);
});
