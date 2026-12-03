import { expect, test, type Page } from "@playwright/test";

// T25b: a returning pick (Remove, then Undo) must never paint at its end state before its entrance
// starts. Images are slow: the route delays every image response, and because a page reuses an
// image it already holds for the same URL without a new request, `decode()` is slowed to 250 ms as
// well (under the 300 ms cap) so the wait spans many frames. Every animation frame is sampled from
// the tap until the entrance has run.
type Sample = { decoding: boolean; present: boolean; layer: number; parts: number };

const SLOW_DECODE = `
  window.__decoding = 0;
  HTMLImageElement.prototype.decode = function () {
    window.__decoding++;
    return new Promise((r) => setTimeout(() => { window.__decoding--; r(); }, 250));
  };
`;

// Per frame, before paint: the live chicken thigh layer's opacity and the highest opacity of its
// pile and pieces. Full opacity on both is its end state.
const SAMPLE = `
  window.__samples = [];
  const tick = () => {
    const g = document.querySelector('[data-item="chicken-thigh"]:not([data-leaving="true"])');
    const op = (el) => Number(getComputedStyle(el).opacity);
    const parts = g ? [...g.querySelectorAll('[data-part="pile"], [data-part="piece"]')] : [];
    window.__samples.push({
      decoding: window.__decoding > 0,
      present: !!g,
      layer: g ? op(g) : 0,
      parts: Math.max(0, ...parts.map(op)),
    });
    if (window.__samples.length < 120) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
`;

async function samplesAfterUndo(page: Page, reduced: boolean): Promise<Sample[]> {
  await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
  await page.route(/\.(png|jpe?g|webp|avif|svg)(\?.*)?$/, async (route) => {
    await new Promise((r) => setTimeout(r, 250));
    await route.continue();
  });
  await page.addInitScript(SLOW_DECODE);
  await page.goto("/dev/fixture/w18");
  await expect(page.getByTestId("fixture-root")).toHaveAttribute("data-fixture-ready", "true");
  // The fixture route forces reduced motion; the full-motion case turns it back off.
  if (!reduced) await page.evaluate("delete document.documentElement.dataset.reducedMotion");
  await page.getByTestId("bowl-popover-remove").click();
  await expect(page.locator('[data-item="chicken-thigh"]:not([data-leaving="true"])')).toHaveCount(
    0,
  );
  await page.evaluate(SAMPLE);
  await page.getByTestId("toast-undo").click();
  await expect
    .poll(() => page.evaluate<number>("window.__samples.length"), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(120);
  return page.evaluate<Sample[]>("window.__samples");
}

const whole = (s: Sample) => s.present && s.layer >= 1 && s.parts >= 1;
const shows = (s: Sample) => s.present && s.layer > 0 && s.parts > 0;

test("full motion: no frame shows the returning pick whole before its entrance", async ({
  page,
}) => {
  const samples = (await samplesAfterUndo(page, false)).filter((s) => s.present);
  const waiting = samples.filter((s) => s.decoding);
  expect(waiting.length).toBeGreaterThan(3);
  expect(waiting.filter(shows)).toEqual([]);
  // The first frame that shows anything is part of the entrance, not its end state.
  const first = samples.find(shows);
  expect(first && whole(first)).toBe(false);
  expect(samples.at(-1) && whole(samples.at(-1) as Sample)).toBe(true);
});

test("reduced motion: the returning pick starts its fade on its first frame", async ({ page }) => {
  const samples = (await samplesAfterUndo(page, true)).filter((s) => s.present);
  const [first] = samples;
  expect(first).toBeDefined();
  expect(first && whole(first)).toBe(false);
  expect(first?.layer ?? 1).toBeLessThan(1);
  expect(samples.at(-1) && whole(samples.at(-1) as Sample)).toBe(true);
});
