import { expect, test, type Page } from "@playwright/test";
import {
  checkActionBar,
  checkBowlSvgBudget,
  checkBowlZone,
  checkGridColumns,
  checkNoSidewaysScroll,
  checkOrder,
  checkTargets,
  checkVisible,
  checkZones,
  gridColumnsFor,
} from "./checks.ts";

// Self-tests for the Layer 1 checks: each one must pass a conforming page and catch a broken one,
// or a green layout run proves nothing. Pages are plain markup, so no fixture is involved.
async function mount(page: Page, body: string, width = 375, height = 812): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.setContent(
    `<!doctype html><html><head><style>body{margin:0}</style></head><body>${body}</body></html>`,
  );
}

const box = (id: string, style: string, inner = "") =>
  `<div data-testid="${id}" style="${style}">${inner}</div>`;

test("visibility check flags missing and hidden test ids", async ({ page }) => {
  await mount(page, box("a", "height:10px") + box("b", "height:10px;visibility:hidden"));
  expect(await checkVisible(page, ["a"])).toEqual([]);
  expect(await checkVisible(page, ["b", "c"])).toEqual(["b is not visible", "c is not visible"]);
});

test("visibility check treats a fully transparent element or ancestor as hidden", async ({
  page,
}) => {
  await mount(
    page,
    box("faded", "height:10px;opacity:0") +
      `<div style="opacity:0">${box("inner", "height:10px")}</div>` +
      box("dim", "height:10px;opacity:0.5"),
  );
  expect(await checkVisible(page, ["faded", "inner", "dim"])).toEqual([
    "faded is not visible",
    "inner is not visible",
  ]);
});

test("visibility check requires the element to reach into the viewport", async ({ page }) => {
  await mount(
    page,
    box("spacer", "height:800px") + box("edge", "height:20px") + box("below", "height:20px"),
  );
  expect(await checkVisible(page, ["edge", "below"])).toEqual(["below is not visible"]);
});

test("order check holds top to bottom and catches a swap", async ({ page }) => {
  await mount(page, box("top", "height:20px") + box("bottom", "height:20px"));
  expect(await checkOrder(page, ["top", "bottom"], 375)).toEqual([]);
  expect(await checkOrder(page, ["bottom", "top"], 375)).toEqual([
    "order: top is not after bottom",
  ]);
});

test("order check accepts side by side panes only on wide layouts", async ({ page }) => {
  const panes =
    `<div style="display:flex">` +
    box("left", "width:600px;height:200px") +
    box("right", "width:600px;height:100px") +
    `</div>`;
  await mount(page, panes, 1280, 800);
  expect(await checkOrder(page, ["left", "right"], 1280)).toEqual([]);
  expect(await checkOrder(page, ["left", "right"], 768)).toHaveLength(1);
});

test("zone check allows 1 px and flags more", async ({ page }) => {
  await mount(page, box("header", "height:45px") + box("bar", "height:58px"));
  expect(await checkZones(page, { header: 44 })).toEqual([]);
  expect(await checkZones(page, { bar: 60, gone: 40 })).toEqual([
    "zone bar is 58 tall, expected 60",
    "zone gone is missing",
  ]);
});

test("bowl zone check compares against the viewport share", async ({ page }) => {
  await mount(page, box("bowl", "height:324.8px"), 375, 812);
  expect(await checkBowlZone(page, 40, 812)).toEqual([]);
  expect(await checkBowlZone(page, 28, 812)).toHaveLength(1);
});

test("sideways scroll is caught", async ({ page }) => {
  await mount(page, box("ok", "width:100%"));
  expect(await checkNoSidewaysScroll(page)).toEqual([]);
  await mount(page, box("wide", "width:500px;height:10px"));
  expect(await checkNoSidewaysScroll(page)).toEqual(["page scrolls sideways by 125"]);
});

test("small targets are caught, compact tags get 24 px and demo chrome is ignored", async ({
  page,
}) => {
  await mount(
    page,
    `<button data-testid="big" style="width:44px;height:44px">a</button>` +
      `<ul data-compact="true"><li><button data-testid="tag" style="width:24px;height:24px">b</button></li></ul>` +
      `<button data-testid="sheet-demo-open" style="height:30px">c</button>`,
  );
  expect(await checkTargets(page)).toEqual([]);
  await mount(
    page,
    `<button data-testid="small" style="width:44px;height:30px">a</button>` +
      `<a href="/x" style="display:inline-block;width:20px;height:20px">link</a>`,
  );
  expect(await checkTargets(page)).toEqual([
    "target small is 44x30, minimum 44",
    'target a "link" is 20x20, minimum 44',
  ]);
});

test("links inline in running text are exempt from the target size, as in WCAG 2.5.8", async ({
  page,
}) => {
  await mount(page, `<p>The code is open on <a href="/x">GitHub</a>.</p>`);
  expect(await checkTargets(page)).toEqual([]);
});

test("a toast too close to the action bar or covering it is caught", async ({ page }) => {
  const bar = box("actionbar", "position:fixed;bottom:0;left:0;right:0;height:60px");
  await mount(page, bar + box("toast", "position:fixed;bottom:72px;left:0;height:40px"));
  expect(await checkActionBar(page)).toEqual([]);
  await mount(
    page,
    bar + box("toast", "position:fixed;bottom:20px;left:0;right:0;height:40px;z-index:1"),
  );
  expect(await checkActionBar(page)).toEqual([
    "toast is -40 px above the action bar, minimum 12",
    "action bar is covered by toast",
  ]);
});

test("an open modal sheet may cover the action bar, but a toast still keeps its gap", async ({
  page,
}) => {
  const bar = box("actionbar", "position:fixed;bottom:0;left:0;right:0;height:60px");
  const sheet = `<div role="dialog" aria-modal="true" data-testid="sheet-filters"
    style="position:fixed;bottom:0;left:0;right:0;height:400px;z-index:2"></div>`;
  await mount(page, bar + sheet);
  expect(await checkActionBar(page)).toEqual([]);
  await mount(
    page,
    bar + sheet + box("toast", "position:fixed;bottom:20px;left:0;height:40px;z-index:3"),
  );
  expect(await checkActionBar(page)).toEqual(["toast is -40 px above the action bar, minimum 12"]);
});

test("something other than the open modal covering the action bar is still caught", async ({
  page,
}) => {
  const bar = box("actionbar", "position:fixed;bottom:0;left:0;right:0;height:60px");
  const sheet = `<div role="dialog" aria-modal="true" data-testid="sheet-filters"
    style="position:fixed;top:0;left:0;right:0;height:200px;z-index:2"></div>`;
  await mount(
    page,
    bar + sheet + box("banner", "position:fixed;bottom:0;left:0;right:0;height:80px;z-index:3"),
  );
  expect(await checkActionBar(page)).toEqual(["action bar is covered by banner"]);
});

test("the bowl SVG node budget is 150 rendered nodes", async ({ page }) => {
  const defs = `<defs>${"<symbol><image/></symbol>".repeat(60)}</defs>`;
  const svg = (n: number) => `<svg>${defs}${"<circle r='1'/>".repeat(n - 1)}</svg>`;
  await mount(page, box("bowl", "", svg(150)));
  expect(await checkBowlSvgBudget(page)).toEqual([]);
  await mount(page, box("bowl", "", svg(151)));
  expect(await checkBowlSvgBudget(page)).toEqual(["bowl has 151 rendered SVG nodes, budget 150"]);
});

test("grid columns follow the width breakpoints", async ({ page }) => {
  expect([375, 600, 1023, 1280, 1600].map(gridColumnsFor)).toEqual([2, 3, 3, 3, 4]);
  const grid = (cols: number) =>
    box(
      "grid",
      `display:grid;grid-template-columns:repeat(${String(cols)},1fr)`,
      `<div style="grid-column:1/-1">filters</div>${'<div data-state="default">x</div>'.repeat(6)}`,
    );
  await mount(page, grid(2));
  expect(await checkGridColumns(page, 375)).toEqual([]);
  await mount(page, grid(3));
  expect(await checkGridColumns(page, 375)).toEqual(["grid has 3 columns at 375, expected 2"]);
});

test("a grid holding no ingredient cards, such as the Sauce step's pad, has no columns to check", async ({
  page,
}) => {
  await mount(
    page,
    box(
      "grid",
      "display:grid;grid-template-columns:repeat(2,1fr)",
      '<div style="grid-column:1/-1">pad</div>',
    ),
  );
  expect(await checkGridColumns(page, 375)).toEqual([]);
});

test("cards wrapped away from the grid's direct children are caught, not skipped", async ({
  page,
}) => {
  await mount(
    page,
    box(
      "grid",
      "display:grid;grid-template-columns:repeat(2,1fr)",
      '<div><div data-state="default">x</div></div>'.repeat(4),
    ),
  );
  expect(await checkGridColumns(page, 375)).toEqual([
    "grid cards are not its direct children, so its columns cannot be counted",
  ]);
});
