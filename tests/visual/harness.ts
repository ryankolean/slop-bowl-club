// Shared by the visual and a11y specs (T46). Fixtures are collected from src/dev/fixtures at
// load time, so a UI task adds a fixture file and its baselines without touching these specs (C9).
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { expect, type Page } from "@playwright/test";
import { missingVisible } from "./checks.ts";

// A structural copy of C9's Fixture, limited to what the harness reads. The fixture modules are
// imported by computed path so the node tsconfig does not typecheck the app sources.
export type HarnessFixture = {
  id: string;
  viewport?: { w: number; h: number };
  scroll?: number;
  expect?: {
    visible?: string[];
    order?: string[];
    zones?: Record<string, number>;
    bowlZone?: { pctOfViewport: number };
  };
  harness?: "app" | "primitives";
};

const FIXTURE_DIR = join(dirname(fileURLToPath(import.meta.url)), "../../src/dev/fixtures");

/** C9 default when a fixture names no viewport: the 375 phone frame the W wireframes use. */
export const DEFAULT_VIEWPORT = { w: 375, h: 812 } as const;

/** Start date for every capture, so nothing date based moves a baseline. */
export const FIXED_TIME = new Date("2026-06-01T12:00:00Z");

function isFixture(value: unknown): value is HarnessFixture {
  return (
    typeof value === "object" && value !== null && "id" in value && typeof value.id === "string"
  );
}

export async function loadFixtures(): Promise<HarnessFixture[]> {
  const files = readdirSync(FIXTURE_DIR)
    .filter((f) => f.endsWith(".ts"))
    .sort();
  const fixtures: HarnessFixture[] = [];
  for (const file of files) {
    const mod: unknown = await import(pathToFileURL(join(FIXTURE_DIR, file)).href);
    const value = (mod as { default?: unknown }).default;
    if (!isFixture(value)) throw new Error(`${file} does not default-export a fixture`);
    fixtures.push(value);
  }
  return fixtures;
}

export function viewportOf(f: HarnessFixture): { width: number; height: number } {
  const v = f.viewport ?? DEFAULT_VIEWPORT;
  return { width: v.w, height: v.h };
}

/**
 * The gallery stacks every component's demo on one long page, so a gallery fixture's subject (its
 * first expected test id) is scrolled to the top of the viewport. Subjects inside a fixed layer,
 * such as an open sheet or the full screen Reveal, are already in view and are left alone: the
 * Reveal harness applies `scroll` to its own container.
 */
const SCROLL_TO_SUBJECT = `(id) => {
  const el = document.querySelector('[data-testid="' + CSS.escape(id) + '"]');
  if (!el) return;
  for (let p = el; p; p = p.parentElement) {
    if (getComputedStyle(p).position === "fixed") return;
  }
  window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY);
}`;

/** Opens a fixture at its viewport and waits until it is safe to measure or screenshot. */
export async function openFixture(page: Page, f: HarnessFixture): Promise<void> {
  await page.setViewportSize(viewportOf(f));
  // A fixed start date that keeps flowing: GSAP's ticker reads Date.now, so a frozen clock
  // (setFixedTime) would hold every tween on its first frame.
  await page.clock.install({ time: FIXED_TIME });
  await page.clock.resume();
  await page.goto(`/dev/fixture/${f.id}`);
  const root = page.getByTestId("fixture-root");
  await expect(root).toHaveAttribute("data-fixture-ready", "true");
  // Pages are lazy chunks (C9 routes); readiness flips before a chunk arrives and renders.
  await page.waitForLoadState("networkidle");
  const subject = f.expect?.visible?.[0];
  if (f.harness === "primitives" && subject) {
    await page.evaluate(`(${SCROLL_TO_SUBJECT})(${JSON.stringify(subject)})`);
  } else if (f.scroll) {
    // The builder body never scrolls; its card grid is the only scroll container (spec, Mobile
    // layout), so a builder fixture's `scroll` moves the grid (SUMMIT-487). Other pages scroll
    // the window. The scroll event lands a frame later, so wait for the layout to answer it.
    await page.evaluate(`(async (top) => {
      const grid = document.querySelector('[data-testid="grid"]');
      if (grid) grid.scrollTop = top;
      else window.scrollTo(0, top);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    })(${String(f.scroll)})`);
  }
  // Every image decoded, so a capture never catches one half painted.
  await page.evaluate(
    "Promise.all(Array.from(document.images, (img) => img.decode().catch(() => undefined)))",
  );
}

const SCREENSHOT_DIR = join(dirname(fileURLToPath(import.meta.url)), "__screenshots__");

/** C9 baseline name: `<fixtureId>-<width>.png`. */
export function baselineName(f: HarnessFixture): string {
  return `${f.id}-${String(viewportOf(f).width)}.png`;
}

export function hasBaseline(f: HarnessFixture): boolean {
  return existsSync(join(SCREENSHOT_DIR, baselineName(f)));
}

/**
 * A fixture is pending while it does not yet show what it declares: it has no baseline and some
 * expected test id is not visible (T11 wrote fixtures ahead of the screens). Pending fixtures
 * still load cleanly and pass axe, and get no baseline of the wrong picture. Layout and pixel
 * checks start once the fixture renders as declared; from then on a missing baseline fails until
 * the owning task commits one rendered in CI, and a regression fails against that baseline.
 */
export async function pendingIds(page: Page, f: HarnessFixture): Promise<string[]> {
  if (hasBaseline(f)) return [];
  return missingVisible(page, f.expect?.visible ?? []);
}

/** Collects console errors and uncaught exceptions; the definition of done allows none. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}
