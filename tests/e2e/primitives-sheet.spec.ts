import { expect, test, type Page } from "@playwright/test";

// T21a: the primitives-sheet fixture shows the Sheet open over the gallery. Esc, the scrim and
// browser Back close it, focus returns to the opener, and nothing scrolls sideways.
function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function openFixture(page: Page) {
  await page.goto("/dev/fixture/primitives-sheet");
  await expect(page.getByTestId("fixture-root")).toHaveAttribute("data-fixture-ready", "true");
  await expect(page.getByRole("dialog", { name: "Demo sheet" })).toBeVisible();
}

for (const width of [375, 768, 1280]) {
  test(`primitives-sheet opens the sheet at ${width} wide with no sideways scroll`, async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({
      width,
      height: width === 1280 ? 800 : width === 768 ? 1024 : 812,
    });
    await openFixture(page);
    await expect(page.getByTestId("sheet-demo-close")).toBeFocused();
    const overflow = await page.evaluate<number>(
      "document.documentElement.scrollWidth - document.documentElement.clientWidth",
    );
    expect(overflow).toBe(0);
    expect(errors).toEqual([]);
    // PR evidence only; not a visual baseline.
    await page.screenshot({ path: test.info().outputPath(`primitives-sheet-${width}.png`) });
  });
}

test("Esc closes the sheet and focus returns to the opener", async ({ page }) => {
  await openFixture(page);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("sheet-demo")).toHaveCount(0);
  await page.getByTestId("sheet-demo-open").click();
  await expect(page.getByTestId("sheet-demo-close")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("sheet-demo")).toHaveCount(0);
  await expect(page.getByTestId("sheet-demo-open")).toBeFocused();
});

test("browser Back closes the sheet first and stays on the page", async ({ page }) => {
  await openFixture(page);
  await page.goBack();
  await expect(page.getByTestId("sheet-demo")).toHaveCount(0);
  await expect(page).toHaveURL(/\/dev\/fixture\/primitives-sheet$/);
  await expect(page.getByTestId("primitives-harness")).toBeVisible();
});

test("a scrim tap closes the sheet and pops its history entry", async ({ page }) => {
  await openFixture(page);
  await page.getByTestId("scrim").click({ position: { x: 10, y: 10 } });
  await expect(page.getByTestId("sheet-demo")).toHaveCount(0);
  // The sheet's entry is gone, so the next Back leaves instead of hitting a stale entry.
  await expect.poll(() => page.evaluate<unknown>("history.state?.sbc ?? null")).toBeNull();
});

test("dragging the handle down past 30% closes the sheet", async ({ page }) => {
  await openFixture(page);
  const handle = page.getByTestId("sheet-demo-handle");
  const panel = await page.getByTestId("sheet-demo").boundingBox();
  const box = await handle.boundingBox();
  if (!panel || !box) throw new Error("sheet not laid out");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x, y + (panel.height * 0.5 * i) / 10);
  await page.mouse.up();
  await expect(page.getByTestId("sheet-demo")).toHaveCount(0);
  await expect.poll(() => page.evaluate<unknown>("history.state?.sbc ?? null")).toBeNull();
});
