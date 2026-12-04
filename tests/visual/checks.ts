// Layer 1 layout checks (docs/factory/visual-checks.md). Each check returns a list of problems,
// empty when the page conforms, so layout.spec.ts can report every failure of a fixture at once
// and checks.spec.ts can prove each check catches what it claims to.
//
// Page code runs as strings because the node tsconfig has no DOM lib.
import type { Page } from "@playwright/test";
import type { HarnessFixture } from "./harness.ts";

type Box = { x: number; y: number; w: number; h: number; shown: boolean };

/** Zone heights and bowl size match the spec within 1 px. */
export const TOLERANCE_PX = 1;
export const MIN_TARGET_PX = 44;
export const MIN_COMPACT_TARGET_PX = 24;
export const TOAST_GAP_PX = 12;
export const MAX_BOWL_SVG_NODES = 150;

async function boxes(page: Page, ids: string[]): Promise<Record<string, Box | null>> {
  return page.evaluate<Record<string, Box | null>>(`(() => {
    const out = {};
    for (const id of ${JSON.stringify(ids)}) {
      const el = document.querySelector('[data-testid="' + CSS.escape(id) + '"]');
      if (!el) { out[id] = null; continue; }
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      // A stuck entrance tween leaves opacity at 0 on the element or a wrapper.
      let opaque = true;
      for (let p = el; p; p = p.parentElement) {
        if (getComputedStyle(p).opacity === "0") { opaque = false; break; }
      }
      // Part of it must reach into the viewport: a fixture shows its subject, not something below.
      const inView = r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
      out[id] = { x: r.x, y: r.y, w: r.width, h: r.height,
        shown: r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && opaque && inView };
    }
    return out;
  })()`);
}

/** The test ids a fixture expects to see but that are missing or hidden. */
export async function missingVisible(page: Page, ids: string[]): Promise<string[]> {
  const found = await boxes(page, ids);
  return ids.filter((id) => !found[id]?.shown);
}

export async function checkVisible(page: Page, ids: string[]): Promise<string[]> {
  return (await missingVisible(page, ids)).map((id) => `${id} is not visible`);
}

/**
 * Each id starts at or below the previous one. Wide layouts (1024 and up) put panes side by
 * side, so there a later id may instead start at or right of the previous one's right edge.
 */
export async function checkOrder(page: Page, ids: string[], width: number): Promise<string[]> {
  const found = await boxes(page, ids);
  const problems: string[] = [];
  for (let i = 1; i < ids.length; i++) {
    const a = found[ids[i - 1] ?? ""];
    const b = found[ids[i] ?? ""];
    if (!a || !b) {
      problems.push(`order: ${!a ? ids[i - 1] : ids[i]} is missing`);
      continue;
    }
    const below = b.y >= a.y + a.h - TOLERANCE_PX;
    const rightOf = width >= 1024 && b.x >= a.x + a.w - TOLERANCE_PX;
    if (!below && !rightOf) problems.push(`order: ${ids[i]} is not after ${ids[i - 1]}`);
  }
  return problems;
}

export async function checkZones(page: Page, zones: Record<string, number>): Promise<string[]> {
  const ids = Object.keys(zones);
  const found = await boxes(page, ids);
  const problems: string[] = [];
  for (const id of ids) {
    const want = zones[id] ?? 0;
    const box = found[id];
    if (!box) problems.push(`zone ${id} is missing`);
    else if (Math.abs(box.h - want) > TOLERANCE_PX)
      problems.push(`zone ${id} is ${String(box.h)} tall, expected ${String(want)}`);
  }
  return problems;
}

export async function checkBowlZone(page: Page, pct: number, vh: number): Promise<string[]> {
  const box = (await boxes(page, ["bowl"]))["bowl"];
  if (!box) return ["bowl zone: bowl is missing"];
  const want = (vh * pct) / 100;
  return Math.abs(box.h - want) > TOLERANCE_PX
    ? [`bowl zone is ${String(box.h)} tall, expected ${String(pct)}% of ${String(vh)}`]
    : [];
}

export async function checkNoSidewaysScroll(page: Page): Promise<string[]> {
  const overflow = await page.evaluate<number>(
    "document.documentElement.scrollWidth - document.documentElement.clientWidth",
  );
  return overflow > 0 ? [`page scrolls sideways by ${String(overflow)}`] : [];
}

/**
 * Buttons, tabs, radios and links are at least 44x44 (24 inside compact allergen tags). The
 * gallery's own demo controls (`*-demo-open`, `*-demo-close`) are harness chrome, not product UI.
 * Links laid out inline in running text (credits, "open on GitHub") take the WCAG 2.5.8 inline
 * exception: their size is set by the line of text around them.
 */
export async function checkTargets(page: Page): Promise<string[]> {
  return page.evaluate<string[]>(`(() => {
    const out = [];
    const sel = 'button, a[href], [role="tab"], [role="radio"]';
    for (const el of document.querySelectorAll(sel)) {
      const id = el.getAttribute("data-testid") || "";
      if (/-demo-(open|close)$/.test(id)) continue;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || s.visibility === "hidden") continue;
      if (el.tagName === "A" && s.display === "inline") continue;
      const min = el.closest('[data-compact="true"]') ? ${String(MIN_COMPACT_TARGET_PX)} : ${String(MIN_TARGET_PX)};
      if (r.width < min - 0.5 || r.height < min - 0.5) {
        const name = id || el.tagName.toLowerCase() + ' "' + (el.textContent || "").trim().slice(0, 24) + '"';
        out.push("target " + name + " is " + Math.round(r.width) + "x" + Math.round(r.height) + ", minimum " + min);
      }
    }
    return out;
  })()`);
}

/**
 * A toast sits at least 12 px above the action bar, and nothing covers the action bar. An open
 * modal sheet or popover owns the screen until it closes, so covering the bar is its job then.
 */
export async function checkActionBar(page: Page): Promise<string[]> {
  return page.evaluate<string[]>(`(() => {
    const bar = document.querySelector('[data-testid="actionbar"]');
    if (!bar) return [];
    const out = [];
    const b = bar.getBoundingClientRect();
    const toast = document.querySelector('[data-testid="toast"]');
    if (toast) {
      const t = toast.getBoundingClientRect();
      if (b.top - t.bottom < ${String(TOAST_GAP_PX)} - 0.5)
        out.push("toast is " + Math.round(b.top - t.bottom) + " px above the action bar, minimum ${String(TOAST_GAP_PX)}");
    }
    const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    const byModal = hit && hit.closest('[aria-modal="true"], [data-testid="scrim"]');
    if (hit && !byModal && !bar.contains(hit)) out.push("action bar is covered by " + (hit.getAttribute("data-testid") || hit.tagName.toLowerCase()));
    return out;
  })()`);
}

export async function checkBowlSvgBudget(page: Page): Promise<string[]> {
  // Counts rendered nodes only: <defs> holds one shared <symbol> per atlas frame that the
  // pieces reference with <use>, and the T19 spike measured the rendered count as the cost.
  const count = await page.evaluate<number>(
    `(() => { const b = document.querySelector('[data-testid="bowl"]');
      if (!b) return 0;
      return [...b.querySelectorAll("svg, svg *")].filter((n) => !n.closest("defs")).length; })()`,
  );
  return count > MAX_BOWL_SVG_NODES
    ? [`bowl has ${String(count)} rendered SVG nodes, budget ${String(MAX_BOWL_SVG_NODES)}`]
    : [];
}

/** Spec grid columns by width: 2 on phones, 3 from 600, 4 from 1600. */
export function gridColumnsFor(width: number): number {
  if (width >= 1600) return 4;
  if (width >= 600) return 3;
  return 2;
}

/**
 * Counts the columns the ingredient cards (`data-state`) fill. Full-row parts (the desktop filter
 * chips, an empty-step note, the Sauce step's pad) are not columns, and a grid with no cards has
 * nothing to check.
 */
export async function checkGridColumns(page: Page, width: number): Promise<string[]> {
  const cols = await page.evaluate<number>(`(() => {
    const g = document.querySelector('[data-testid="grid"]');
    if (!g) return 0;
    const lefts = new Set();
    const cards = g.querySelectorAll(":scope > [data-state]");
    // Cards nested deeper would read as "no cards" and skip the check, so say so instead.
    if (cards.length === 0 && g.querySelector("[data-state]")) return -1;
    for (const c of cards) {
      const r = c.getBoundingClientRect();
      if (r.width > 0) lefts.add(Math.round(r.left));
    }
    return lefts.size;
  })()`);
  if (cols === -1)
    return ["grid cards are not its direct children, so its columns cannot be counted"];
  if (cols === 0) return [];
  const want = gridColumnsFor(width);
  return cols === want
    ? []
    : [`grid has ${String(cols)} columns at ${String(width)}, expected ${String(want)}`];
}

/** Every Layer 1 check that applies to a fixture's declared expectations. */
export async function layoutProblems(page: Page, f: HarnessFixture, width: number, height: number) {
  const e = f.expect ?? {};
  return [
    ...(await checkVisible(page, e.visible ?? [])),
    ...(e.order ? await checkOrder(page, e.order, width) : []),
    ...(e.zones ? await checkZones(page, e.zones) : []),
    ...(e.bowlZone ? await checkBowlZone(page, e.bowlZone.pctOfViewport, height) : []),
    ...(await checkNoSidewaysScroll(page)),
    ...(await checkTargets(page)),
    ...(await checkActionBar(page)),
    ...(await checkBowlSvgBudget(page)),
    ...(await checkGridColumns(page, width)),
  ];
}
