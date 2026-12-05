import { expect, test, type Locator, type Page } from "@playwright/test";

// T25e (SUMMIT-538): closing an overlay from inside the app (Esc, a scrim tap) goes back with the
// app's own `history.back()`. Motion must not finish on that Back, so the Popover close fade and
// its Scrim fade (C7 registry, T11c) play out instead of snapping. A real browser Back is still
// navigation input and finishes running motion (spec, Interruptibility).

const CLOCK_START = Date.UTC(2026, 11, 4);
const FRAME_MS = 16;
// Past every entrance and the popover's 150 ms open fade.
const SETTLE_MS = 2000;
// Partway through both close fades: the popover's 150 ms and the scrim's 250 ms.
const MID_FADE_MS = 75;

// Counts every popstate, so a test knows the browser has finished the traverse a Back started.
const COUNT_POPS = `
  window.__pops = 0;
  window.addEventListener("popstate", () => { window.__pops += 1; });
`;
const pops = (page: Page) => page.evaluate<number>("window.__pops");

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

/** Steps the paused clock a frame at a time until `locator` is on the page. */
async function settle(page: Page, locator: Locator): Promise<void> {
  const deadline = Date.now() + 20_000;
  while ((await locator.count()) === 0) {
    expect(Date.now(), "the page renders").toBeLessThan(deadline);
    await page.clock.runFor(FRAME_MS);
  }
}

const panel = (page: Page) => page.getByTestId("popover-bowl");
const scrim = (page: Page) => panel(page).locator("xpath=..").getByTestId("scrim");

// The popover panel and the scrim mounted beside it, by computed opacity (null once unmounted).
// Read in the page, since this project's e2e types have no DOM.
const PANEL = `document.querySelector('[data-testid="popover-bowl"]')`;
const SCRIM = `${PANEL}?.parentElement?.querySelector('[data-testid="scrim"]')`;

async function opacity(page: Page, which: "panel" | "scrim"): Promise<number | null> {
  const el = which === "panel" ? PANEL : SCRIM;
  return page.evaluate<number | null>(
    `(() => { const el = ${el}; return el ? Number(getComputedStyle(el).opacity) : null; })()`,
  );
}

/** Loads /build on a paused fake clock, picks a base and opens its popover from the bowl. */
async function openPopover(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(COUNT_POPS);
  // Installed and paused before load, so GSAP's ticker, timers and animation frames move only by
  // `runFor`: the real time a slow runner spends loading never counts.
  await page.clock.install({ time: CLOCK_START });
  await page.clock.pauseAt(CLOCK_START + 60_000);
  await page.goto("/build");
  const card = page.getByTestId("card-rice-jasmine-body");
  await settle(page, card);
  await card.click();
  await expect(card).toHaveAttribute("aria-pressed", "true");
  const part = page.getByTestId("bowl-svg").getByRole("button", { name: /jasmine/i });
  await settle(page, part);
  await page.clock.runFor(SETTLE_MS);
  await part.focus();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  await page.clock.runFor(SETTLE_MS);
  expect(await opacity(page, "panel")).toBe(1);
}

/** Closes from inside the app, waits for its Back to land, then reads both fades mid-way. */
async function midFade(page: Page, close: () => Promise<void>): Promise<void> {
  const before = await pops(page);
  await close();
  await expect.poll(() => pops(page), { message: "the app's own Back landed" }).toBe(before + 1);
  await page.clock.runFor(MID_FADE_MS);
  const p = await opacity(page, "panel");
  const s = await opacity(page, "scrim");
  expect(p, "popover partway through its close fade").not.toBeNull();
  expect(p).toBeGreaterThan(0);
  expect(p).toBeLessThan(1);
  expect(s, "scrim partway through its fade out").not.toBeNull();
  expect(s).toBeGreaterThan(0);
  expect(s).toBeLessThan(1);
  await page.clock.runFor(SETTLE_MS);
  await expect(panel(page)).toHaveCount(0);
}

test.describe.configure({ timeout: 60_000 });

test("Esc fades the popover and its scrim out instead of snapping", async ({ page }) => {
  const errors = watch(page);
  await openPopover(page);
  await midFade(page, () => page.keyboard.press("Escape"));
  expect(errors).toEqual([]);
});

test("a scrim tap fades the popover and its scrim out instead of snapping", async ({ page }) => {
  const errors = watch(page);
  await openPopover(page);
  // Bottom left of the viewport: outside the popover, which sits over the bowl.
  await midFade(page, () => scrim(page).click({ position: { x: 4, y: 780 } }));
  expect(errors).toEqual([]);
});

test("a real browser Back still finishes running motion", async ({ page }) => {
  const errors = watch(page);
  await openPopover(page);
  // Close, then open again with the clock held: the open fades now sit at their start, running.
  await page.keyboard.press("Escape");
  await page.clock.runFor(SETTLE_MS);
  await expect(panel(page)).toHaveCount(0);
  await page
    .getByTestId("bowl-svg")
    .getByRole("button", { name: /jasmine/i })
    .focus();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  expect(await opacity(page, "panel")).toBeLessThan(1);

  const before = await pops(page);
  await page.goBack();
  await expect.poll(() => pops(page), { message: "the user's Back landed" }).toBe(before + 1);
  // No clock time has passed. Without `finishAll()` on the Back, the close fade would take over
  // from the open fade's start and leave the popover faint; with it the open fade lands at 1
  // first. Whether the close fade that the Back's own popstate starts is finished too depends on
  // listener order, so the popover is either fully opaque or already gone.
  const after = await opacity(page, "panel");
  expect(after === null || after === 1, `popover opacity ${String(after)}`).toBe(true);
  expect(errors).toEqual([]);
});
