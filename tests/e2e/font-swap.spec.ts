import { expect, test, type Page } from "@playwright/test";

// T46a: the brand face registers after load (src/styles/fonts.ts), so it swaps in while a phone is
// still looking at the page. Lighthouse counted the Reveal's action buttons moving as a layout
// shift on /s/. The metric-matched fallback face in tokens.css keeps that swap from reflowing the
// page: lines may drift sideways by a few pixels (the faces' glyph widths differ slightly per
// platform), but nothing changes rows. How far an unmatched fallback moves things depends on the
// machine's system fonts (the CI Lighthouse runner wraps a row; the Playwright image does not), so
// the test also requires the matched face to resolve, which holds on every machine with Arial or
// its metric twins.
const SHARE = "/s/ARAEQlMcSNH0WKjM4PUJIA";
/** A reflow moves rows; sub-pixel rounding does not. */
const MAX_DY_PX = 1;
/** Lighthouse weighs distance over the viewport's larger side: 24 px is under 3% of 823. */
const MAX_DX_PX = 24;
/** Lighthouse calls CLS 0.1 "needs improvement"; the swap may cost a tenth of that. */
const MAX_SWAP_CLS = 0.01;

type Box = { id: string; x: number; y: number };

async function boxes(page: Page): Promise<Box[]> {
  const out: Box[] = [];
  for (const [i, el] of (
    await page.locator('[data-testid^="reveal-"], header h1').all()
  ).entries()) {
    const r = await el.boundingBox();
    if (!r) continue;
    out.push({ id: (await el.getAttribute("data-testid")) ?? `h1-${String(i)}`, x: r.x, y: r.y });
  }
  return out;
}

test("the brand font swapping in does not reflow the share page's Reveal", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 412, height: 823 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  // The e2e server is a fixtures build, which registers the brand face at startup (src/main.tsx).
  // Holding its files back makes the page lay out in the fallback face first, as a phone does.
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/fonts/*.woff2", async (route) => {
    await held;
    await route.continue();
  });
  await page.addInitScript(
    `window.__cls = 0;
     if (PerformanceObserver.supportedEntryTypes.includes("layout-shift")) {
       new PerformanceObserver((list) => {
         for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
       }).observe({ type: "layout-shift", buffered: true });
     }`,
  );
  await page.goto(SHARE);
  await expect(page.getByTestId("reveal-publish")).toBeVisible();

  const before = await boxes(page);
  const settled = Number(await page.evaluate("window.__cls"));
  const faces = String(
    await page.evaluate(
      `[...document.fonts].filter((f) => f.family.includes("Fallback")).map((f) => f.weight + ":" + f.status).join(" ")`,
    ),
  );
  release();
  await expect
    .poll(() => page.evaluate(`document.fonts.check('700 16px "M PLUS Rounded 1c"')`))
    .toBe(true);
  await page.evaluate("document.fonts.ready");
  await page.evaluate("new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))");
  const after = await boxes(page);
  const swapCls = Number(await page.evaluate("window.__cls")) - settled;
  await context.close();

  expect(after.map((b) => b.id)).toEqual(before.map((b) => b.id));
  const moved = after.flatMap((b, i) => {
    const f = before[i];
    if (!f) return [b.id];
    const dx = b.x - f.x;
    const dy = b.y - f.y;
    return Math.abs(dy) > MAX_DY_PX || Math.abs(dx) > MAX_DX_PX
      ? [`${b.id} dx ${dx.toFixed(1)} dy ${dy.toFixed(1)}`]
      : [];
  });
  expect(faces, "the matched regular fallback face resolves").toContain("400:loaded");
  expect(moved, `fallback faces: ${faces}`).toEqual([]);
  // WebKit reports no layout-shift entries, so its score stays 0 and the geometry above decides.
  expect(swapCls, `fallback faces: ${faces}`).toBeLessThan(MAX_SWAP_CLS);
});
