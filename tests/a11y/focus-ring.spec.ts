import { expect, test } from "@playwright/test";
import { loadFixtures, openFixture } from "../visual/harness.ts";

// WCAG "Focus visible": an outline takes no room in the layout, so a scrolling ancestor cuts it
// without any overflow to notice. In the two-pane layout the step tabs are the first row of the
// scrolling pane, and each tab's target already reaches 2 px above it.
const VIEWPORT = { w: 1280, h: 800 };
const TABS = ["tab-base", "tab-protein", "tab-veg", "tab-sauce"];

// How far the focused element's ring passes each edge of every ancestor that clips. A string, as in
// the visual harness: the node tsconfig has no DOM types.
const RING = `(() => {
  const el = document.activeElement;
  const style = getComputedStyle(el);
  const width = parseFloat(style.outlineWidth);
  const reach = width + parseFloat(style.outlineOffset);
  const box = el.getBoundingClientRect();
  const cut = [];
  let clippers = 0;
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(p);
    if (overflowX === "visible" && overflowY === "visible") continue;
    clippers += 1;
    const edge = p.getBoundingClientRect();
    const top = edge.top + p.clientTop;
    const left = edge.left + p.clientLeft;
    const over = {
      top: top - (box.top - reach),
      left: left - (box.left - reach),
      bottom: box.bottom + reach - (top + p.clientHeight),
      right: box.right + reach - (left + p.clientWidth),
    };
    for (const [side, px] of Object.entries(over)) {
      if (px > 0.5) cut.push(side + " by " + px.toFixed(1) + " px");
    }
  }
  return {
    id: el.dataset.testid,
    focusVisible: el.matches(":focus-visible"),
    line: style.outlineStyle,
    width,
    cut,
    clipped: clippers > 0,
  };
})()`;

test("a focused step tab shows its whole ring in the two-pane layout", async ({ page }) => {
  const fixture = (await loadFixtures()).find((f) => f.id === "w03");
  if (!fixture) throw new Error("fixture w03 is missing");
  await openFixture(page, { ...fixture, viewport: VIEWPORT });

  for (const id of TABS) {
    // A key press first, so the browser treats the focus as keyboard focus.
    await page.keyboard.press("Shift");
    await page.getByTestId(id).focus();
    // `clipped`: without a clipping ancestor the check would pass for the wrong reason.
    expect(await page.evaluate(RING)).toEqual({
      id,
      focusVisible: true,
      line: "solid",
      width: 2,
      cut: [],
      clipped: true,
    });
  }
});
