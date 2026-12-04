import { expect, test, type Page } from "@playwright/test";

// T27, T30e: the sauce station fixtures render, nothing scrolls sideways, the console stays clean,
// and the sheet keeps focus inside. The Build page opens the station as a sheet below 1024 px and
// as the side pane at desktop, so each row runs at the widths where its layout applies: W06 is the
// sheet at 375 and 768 (and the station at 1280), D01 is the desktop pane at 1280, and the W17 pad
// rows run at every width.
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

/**
 * Opens d01 at 1280 and waits for the pane itself. `data-fixture-ready` turns true before the lazy
 * Build page mounts the pane, so the pane, the fixture's seeded draft (Spicy mayo's sriracha in the
 * heat row) and the commit bar are the state to wait on before any click.
 */
async function openPane(page: Page) {
  await page.setViewportSize(sizeFor(1280));
  await openFixture(page, "d01");
  await expect(page.getByTestId("sauce-station")).toHaveAttribute("data-layout", "pane");
  await expect(page.getByTestId("sauce-chip-s-sriracha")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("sauce-commit")).toBeVisible();
}

const ALL = [375, 768, 1280];
const SHEET = [375, 768];
const DESKTOP = [1280];

function sizeFor(width: number) {
  return { width, height: width === 1280 ? 800 : width === 768 ? 1024 : 812 };
}

const FIXTURES: { id: string; widths: number[]; visible: string[] }[] = [
  { id: "w06", widths: SHEET, visible: ["sheet-sauce", "sauce-stamp", "sauce-commit"] },
  { id: "w06", widths: DESKTOP, visible: ["sauce-station", "sauce-stamp", "sauce-commit"] },
  { id: "w17", widths: ALL, visible: ["sauce-summary-0", "sauce-pad-add-second"] },
  { id: "w17-empty", widths: ALL, visible: ["sauce-pad-open", "sauce-pad-quick-spicy-mayo"] },
  // toBeVisible checks that each id renders, not that it is in view: the Aromatics row sits below
  // the pane's fold at 1280 x 800 (see d01.ts), and the pane test below scrolls every row into view.
  {
    id: "d01",
    widths: DESKTOP,
    visible: ["sauce-station", "sauce-slot-aromatic", "sauce-presets-more"],
  },
];

for (const { id, widths, visible } of FIXTURES) {
  for (const width of widths) {
    test(`${id} renders at ${String(width)} wide with no sideways scroll or console errors`, async ({
      page,
    }) => {
      const errors = trackErrors(page);
      await page.setViewportSize(sizeFor(width));
      await openFixture(page, id);
      for (const t of visible) await expect(page.getByTestId(t)).toBeVisible();
      const overflow = await page.evaluate<number>(
        "document.documentElement.scrollWidth - document.documentElement.clientWidth",
      );
      expect(overflow).toBe(0);
      // Opening the station must not scroll the page under it.
      expect(await page.evaluate<number>("window.scrollY")).toBe(0);
      expect(errors).toEqual([]);
      // PR evidence only; not a visual baseline.
      await page.screenshot({ path: test.info().outputPath(`${id}-${String(width)}.png`) });
    });
  }
}

for (const width of SHEET) {
  test(`w06 at ${String(width)} opens the station as a sheet that traps focus, enforces the heat limit, and Esc closes it`, async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.setViewportSize(sizeFor(width));
    await openFixture(page, "w06");
    await expect(page.getByTestId("sheet-sauce")).toBeVisible();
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
    await expect(page.getByTestId("sauce-chip-s-chipotle")).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    expect(errors).toEqual([]);
  });
}

test("d01 at 1280 shows the station as the side pane, not a sheet or dialog", async ({ page }) => {
  const errors = trackErrors(page);
  await openPane(page);
  await expect(page.getByTestId("sheet-sauce")).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Sauce station" })).toHaveCount(0);
  // The pane is the only scroller: nothing in it overflows the page, so no scroll into view can
  // move the page (T30g: the station's visually hidden text once did, by 56 px).
  expect(
    await page.evaluate<number>(
      "document.documentElement.scrollHeight - document.documentElement.clientHeight",
    ),
  ).toBe(0);
  // All five slot rows are in the pane; the last ones are reached by scrolling the pane, not the
  // page.
  // The DOM's own scrollIntoView, as keyboard focus would use: Playwright's scrollIntoViewIfNeeded
  // waits on the browser for the scroll and twice hung there for 28 s with no frame drawn (T30g).
  for (const slot of ["base", "heat", "acid", "sweet", "aromatic"]) {
    const row = page.getByTestId(`sauce-slot-${slot}`);
    await page.evaluate(
      `document.querySelector('[data-testid="sauce-slot-${slot}"]').scrollIntoView({ block: "nearest" })`,
    );
    await expect(row).toBeInViewport();
  }
  expect(await page.evaluate<number>("window.scrollY")).toBe(0);
  expect(errors).toEqual([]);
});

test("d01 at 1280 enforces the heat limit in the pane too", async ({ page }) => {
  const errors = trackErrors(page);
  await openPane(page);
  // The second heat pick fills the slot; checked before the third, so a lost click fails here.
  await page.getByTestId("sauce-chip-s-gochujang").click();
  await expect(page.getByTestId("sauce-chip-s-gochujang")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("sauce-chip-s-chipotle").click();
  await expect(page.getByTestId("sauce-hint")).toHaveText("The heat slot is full");
  await expect(page.getByTestId("sauce-chip-s-chipotle")).toHaveAttribute("aria-pressed", "false");
  expect(errors).toEqual([]);
});
