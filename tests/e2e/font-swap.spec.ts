import { expect, test, type Browser } from "@playwright/test";

// T46a: the brand face registers after load (src/styles/fonts.ts), so it swaps in while a phone is
// still looking at the page. Lighthouse counted the Reveal's action buttons moving as a layout
// shift on /s/. Apple platforms fall back to SF Rounded, already close; elsewhere (Linux CI,
// Windows) the metric-matched fallback face in tokens.css keeps the swap from moving anything.
const SHARE = "/s/ARAEQlMcSNH0WKjM4PUJIA";
// Lighthouse weighs a shift by its distance over the viewport; 2% of 412 px leaves only the few
// pixels a centered line drifts by when the two faces' glyph widths differ slightly.
const TOLERANCE_PX = 8;

type Box = { id: string; x: number; y: number; w: number; h: number };

async function layout(browser: Browser, fonts: boolean): Promise<Box[]> {
  const context = await browser.newContext({
    viewport: { width: 412, height: 823 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  if (!fonts) await page.route("**/fonts/*.woff2", (route) => route.abort());
  await page.goto(SHARE);
  await expect(page.getByTestId("reveal-publish")).toBeVisible();
  // The e2e server is a fixtures build, which registers the brand face at startup (src/main.tsx).
  if (fonts) {
    await expect
      .poll(() => page.evaluate(() => document.fonts.check('700 16px "M PLUS Rounded 1c"')))
      .toBe(true);
  }
  const boxes = await page.$$eval('[data-testid^="reveal-"], header h1', (els) =>
    els.map((el, i) => {
      const r = el.getBoundingClientRect();
      return {
        id: el.getAttribute("data-testid") ?? `${el.tagName}-${String(i)}`,
        x: r.x,
        y: r.y,
        w: r.width,
        h: r.height,
      };
    }),
  );
  await context.close();
  return boxes;
}

test("the brand font swapping in does not move the share page's Reveal", async ({ browser }) => {
  const fallback = await layout(browser, false);
  const brand = await layout(browser, true);
  expect(brand.map((b) => b.id)).toEqual(fallback.map((b) => b.id));
  const moved = brand.filter((b, i) => {
    const f = fallback[i];
    return !f || Math.abs(b.x - f.x) > TOLERANCE_PX || Math.abs(b.y - f.y) > TOLERANCE_PX;
  });
  expect(moved.map((b) => b.id)).toEqual([]);
});
