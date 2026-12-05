import { expect, test } from "@playwright/test";
import { tapCard } from "./support/cards.ts";

// T30b: first visit (spec, First visit; W02) and Surprise me with Undo on the real Build page.

test("prompts on an empty step 1 and fades the prompt after the first pick", async ({ page }) => {
  await page.goto("/build");
  const prompt = page.getByTestId("first-visit-prompt");
  await expect(prompt).toHaveText("Pick a base. Watch it drop.");
  await expect(prompt).toHaveAttribute("data-visible", "true");
  await expect(prompt).toBeInViewport();
  await page.getByTestId("card-rice-jasmine-body").click();
  await expect(prompt).toHaveAttribute("data-visible", "false");
  await expect(prompt).toHaveCSS("opacity", "0");
});

// Records every inline rotation a card gets, so a short wiggle cannot slip between two reads.
const RECORD_ROTATIONS = `
  window.__rotations = [];
  new MutationObserver((records) => {
    for (const r of records) {
      const style = r.target.getAttribute("style") || "";
      if (/rotate\\(-?[0-9.]*[1-9]/.test(style)) window.__rotations.push(style);
    }
  }).observe(document, { attributes: true, attributeFilter: ["style"], subtree: true });
`;
const rotations = "window.__rotations.length";

const CLOCK_START = Date.UTC(2026, 11, 4);
const FRAME_MS = 16;

// Resolves after the page's posted-message tasks queued so far, React's scheduler included, so the
// passive effect that arms the wiggle timer has run. MessageChannel is not on the fake clock.
const AFTER_EFFECTS = `new Promise((resolve) => {
  const c = new MessageChannel();
  c.port1.onmessage = () => resolve(true);
  c.port2.postMessage(0);
})`;

test("wiggles the first card once after about 4 s with no input", async ({ page }) => {
  await page.addInitScript(RECORD_ROTATIONS);
  // Installed and paused before load: on a running fake clock the real time a slow load takes
  // counted toward the 4 s, so the wiggle could fire before the 3.5 s check. Now time moves only
  // by `runFor`, from the frame the page mounted on.
  await page.clock.install({ time: CLOCK_START });
  await page.clock.pauseAt(CLOCK_START + 60_000);
  await page.goto("/build");
  // React holds a Suspense reveal on a timer, so step frames until the grid is on the page.
  const first = page.locator('[data-testid="grid"] > [data-testid^="card-"]').first();
  const deadline = Date.now() + 20_000;
  while ((await first.count()) === 0) {
    expect(Date.now(), "the grid renders").toBeLessThan(deadline);
    await page.clock.runFor(FRAME_MS);
  }
  await expect(first).toBeVisible();
  await expect(page.getByTestId("first-visit-prompt")).toHaveAttribute("data-visible", "true");
  await page.evaluate(AFTER_EFFECTS);
  await page.clock.runFor(3500);
  expect(await page.evaluate<number>(rotations)).toBe(0);
  await page.clock.runFor(1500);
  expect(await page.evaluate<number>(rotations)).toBeGreaterThan(0);
});

test.describe("under reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("never wiggles", async ({ page }) => {
    await page.addInitScript(RECORD_ROTATIONS);
    await page.clock.install();
    await page.goto("/build");
    await expect(
      page.locator('[data-testid="grid"] > [data-testid^="card-"]').first(),
    ).toBeVisible();
    await page.clock.runFor(6000);
    expect(await page.evaluate<number>(rotations)).toBe(0);
  });
});

test("Surprise me on the Reveal loads a new bowl, and Undo brings the old one back", async ({
  page,
}) => {
  await page.goto("/build");
  for (const [step, id] of [
    ["base", "quinoa"],
    ["protein", "tofu"],
  ] as const) {
    await page.getByTestId(`tab-${step}`).click();
    await expect(page.getByTestId(`tab-${step}`)).toHaveAttribute("aria-selected", "true");
    // T02a: quinoa and tofu sit below the fold at 375 x 812, so a bare click scrolls the grid and
    // races the bowl zone's collapse (T30g); tapCard waits for the zone to settle first.
    await tapCard(page, id);
    await expect(page.getByTestId(`card-${id}-body`)).toHaveAttribute("aria-pressed", "true");
  }
  await page.getByTestId("tab-sauce").click();
  await page.getByTestId("sauce-pad-quick-spicy-mayo").click();
  await expect(page.getByTestId("actionbar-next")).toBeEnabled();
  await page.getByTestId("actionbar-next").click();
  await expect(page.getByTestId("reveal")).toBeVisible();
  const draft = () => page.evaluate<string | null>("sessionStorage.getItem('sbc:v1:draft')");
  const before = await draft();

  await page.getByTestId("reveal-surprise").click();
  await expect(page.getByTestId("reveal")).toBeVisible();
  await expect.poll(draft).not.toBe(before);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(draft).toBe(before);
  await expect(page.getByTestId("reveal")).toBeVisible();
});
