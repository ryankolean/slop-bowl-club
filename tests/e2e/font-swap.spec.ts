import { expect, test, type Browser } from "@playwright/test";

// T46a: the brand face registers after load (src/styles/fonts.ts), so it swaps in while a phone is
// still looking at the page. Lighthouse counted the Reveal's action buttons moving as a layout
// shift on /s/. The metric-matched fallback face in tokens.css keeps the swap from moving anything.
const SHARE = "/s/ARAEQlMcSNH0WKjM4PUJIA";
// Lighthouse weighs a shift by its distance over the viewport; 2% of 412 px leaves only the few
// pixels a centered line drifts by when the two faces' glyph widths differ slightly.
const TOLERANCE_PX = 8;

type Box = { id: string; x: number; y: number; w: number; h: number };

async function layout(browser: Browser, fonts: boolean): Promise<{ boxes: Box[]; faces: unknown }> {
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
      .poll(() => page.evaluate(`document.fonts.check('700 16px "M PLUS Rounded 1c"')`))
      .toBe(true);
    await page.evaluate("document.fonts.ready");
  }
  // Which fallback faces resolved (a local() miss reports "error"), for the failure message.
  const faces = await page.evaluate(
    `[...document.fonts].filter((f) => f.family.includes("Fallback")).map((f) => f.weight + ":" + f.status).join(" ")`,
  );
  const boxes: Box[] = [];
  for (const [i, el] of (
    await page.locator('[data-testid^="reveal-"], header h1').all()
  ).entries()) {
    const r = await el.boundingBox();
    if (!r) continue;
    const id = (await el.getAttribute("data-testid")) ?? `h1-${String(i)}`;
    boxes.push({ id, x: r.x, y: r.y, w: r.width, h: r.height });
  }
  await context.close();
  return { boxes, faces };
}

test("the brand font swapping in does not move the share page's Reveal", async ({ browser }) => {
  const { boxes: fallback, faces } = await layout(browser, false);
  const { boxes: brand } = await layout(browser, true);
  expect(brand.map((b) => b.id)).toEqual(fallback.map((b) => b.id));
  const moved = brand.flatMap((b, i) => {
    const f = fallback[i];
    if (!f) return [b.id];
    const dx = b.x - f.x;
    const dy = b.y - f.y;
    return Math.abs(dx) > TOLERANCE_PX || Math.abs(dy) > TOLERANCE_PX
      ? [`${b.id} dx ${dx.toFixed(1)} dy ${dy.toFixed(1)} dw ${(b.w - f.w).toFixed(1)}`]
      : [];
  });
  expect(moved, `fallback faces: ${String(faces)}`).toEqual([]);
});
