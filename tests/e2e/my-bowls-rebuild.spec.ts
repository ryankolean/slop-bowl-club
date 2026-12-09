import { expect, test, type Page } from "@playwright/test";
import { STORAGE_KEYS } from "../../src/contracts/constants.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import { encode } from "../../src/lib/codec.ts";
import { deriveBowl } from "../../src/lib/derive.ts";

// T39a (SUMMIT-529): Rebuild from My bowls lands on the Reveal and plays the same master replay a
// `/s/` link gets, once per Rebuild; under reduced motion the bowl shows finished at once. Playwright's
// fake clock is installed before load (as in rapid-taps.spec.ts), so GSAP's ticker and animation
// frames step only when the test says. Scripts are strings, since the e2e tsconfig has no DOM lib.
const FRAME_MS = 16;
// Longer than the 4 s replay cap.
const SETTLE_MS = 6000;
const CLOCK_START = Date.UTC(2026, 11, 4);

const archetype = ARCHETYPES[0];
if (!archetype) throw new Error("need an archetype");
const SAVED = {
  code: encode(archetype.bowl),
  name: deriveBowl(archetype.bowl).name,
  savedAt: Date.UTC(2026, 10, 30, 12),
};

// As in rapid-taps.spec.ts: each pick and sauce layer's computed opacity, and each base and
// portion group's opacity and box in units of the bowl's width, opacity first. Mid-replay some of these differ from
// the finished bowl; once it ends none do. Layer boxes are left out: a sauce layer's box after the
// replay's goo restore is not the box of a sauce drawn without motion.
const SNAPSHOT = `(() => {
  const svg = document.querySelector('[data-testid="bowl-stage"] > svg');
  if (!svg) return [];
  const box = svg.getBoundingClientRect();
  const r = (n) => Math.round((n * 1000) / box.width) / 1000;
  const op = (el) => Number(getComputedStyle(el).opacity);
  const layers = [...svg.querySelectorAll('[data-layer^="floor-"], [data-layer^="wedge-"], [data-layer^="sauce-"]')];
  return layers.flatMap((g) => [
    op(g) + " " + g.getAttribute("data-layer"),
    ...[...g.querySelectorAll('[data-part="base"], [data-part="lift"], [data-part="portion"]')].map((p) => {
      const b = p.getBoundingClientRect();
      return [op(p), r(b.x - box.x), r(b.y - box.y), r(b.width), r(b.height)].join(" ");
    }),
  ]);
})()`;

const FAKE_DECODE = `
  HTMLImageElement.prototype.decode = function () {
    return new Promise((r) => setTimeout(r, 250));
  };
`;

// The Reveal's mount effect focuses its name, beside the slam beat and the preview upload, so each
// focus of a new name heading is one run of those effects. A Reveal that mounted twice would run
// them twice.
const COUNT_REVEALS = `
  window.__reveals = 0;
  document.addEventListener("focusin", (e) => {
    if (e.target.matches && e.target.matches('[data-testid="reveal-name"]')) window.__reveals += 1;
  }, true);
`;

test.describe.configure({ timeout: 60_000 });

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function open(page: Page, reducedMotion: "reduce" | "no-preference"): Promise<void> {
  await page.emulateMedia({ reducedMotion });
  await page.addInitScript(
    `localStorage.setItem(${JSON.stringify(STORAGE_KEYS.local.myBowls)}, ${JSON.stringify(JSON.stringify([SAVED]))})`,
  );
  await page.addInitScript(FAKE_DECODE);
  await page.addInitScript(COUNT_REVEALS);
  await page.clock.install({ time: CLOCK_START });
  await page.clock.pauseAt(CLOCK_START + 60_000);
  await page.goto("/my");
  await settle(page, `my-bowls-rebuild-${SAVED.code}`);
}

/** Steps the paused clock a frame at a time until `testId` is on the page. */
async function settle(page: Page, testId: string): Promise<void> {
  const deadline = Date.now() + 20_000;
  while ((await page.getByTestId(testId).count()) === 0) {
    expect(Date.now(), `${testId} renders`).toBeLessThan(deadline);
    await page.clock.runFor(FRAME_MS);
  }
}

async function rebuild(page: Page): Promise<void> {
  await page.getByTestId(`my-bowls-rebuild-${SAVED.code}`).click();
  await settle(page, "bowl-svg");
  await expect(page.getByTestId("reveal-name")).toContainText(SAVED.name);
}

const snapshot = (page: Page) => page.evaluate<string[]>(SNAPSHOT);

/** Each layer or part not at its finished opacity or place, as "now vs done", so a failure says which. */
function moving(now: string[], done: string[]): string[] {
  const n = Math.max(now.length, done.length);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    if (now[i] !== done[i]) out.push(`${now[i] ?? "none"} vs ${done[i] ?? "none"}`);
  }
  return out;
}

/**
 * Every layer or part below full opacity at any frame of the first 400 ms. The replay starts each
 * later wedge from opacity 0, so a replay shows up here; a bowl drawn finished never does.
 */
async function hiddenEarly(page: Page): Promise<string[]> {
  const out = new Set<string>();
  for (let t = 0; t <= 400; t += 50) {
    for (const e of await snapshot(page)) if (Number(e.split(" ")[0]) < 1) out.add(e);
    await page.clock.runFor(50);
  }
  return [...out];
}

test("Rebuild plays the replay on the Reveal, once", async ({ page }) => {
  const errors = watch(page);
  await open(page, "no-preference");
  await rebuild(page);
  await page.clock.runFor(400);
  const mid = await snapshot(page);
  await page.clock.runFor(SETTLE_MS);
  const done = await snapshot(page);
  expect(done.length, "the bowl has layers").toBeGreaterThan(0);
  expect(moving(mid, done), "the replay was mid-way 400 ms in").not.toEqual([]);
  expect(
    await page.evaluate<number>("window.__reveals"),
    "the Reveal ran its mount effects once",
  ).toBe(1);

  // Back to My bowls and forward again shows the bowl without replaying it.
  await page.goBack();
  await settle(page, "page-my");
  await page.goForward();
  await settle(page, "bowl-svg");
  expect(await hiddenEarly(page), "no second replay").toEqual([]);
  expect(errors).toEqual([]);
});

test("a reload after Rebuild does not replay", async ({ page }) => {
  const errors = watch(page);
  await open(page, "no-preference");
  await rebuild(page);
  await page.clock.runFor(SETTLE_MS);
  expect(errors).toEqual([]);
  // WebKit may log image access-control errors for cached art across a reload under the fake
  // clock; errors are checked before it.
  await page.reload();
  await settle(page, "bowl-svg");
  expect((await snapshot(page)).length, "the bowl has layers").toBeGreaterThan(0);
  expect(await hiddenEarly(page), "nothing replays after the reload").toEqual([]);
});

test("Rebuild under reduced motion shows the finished bowl at once", async ({ page }) => {
  const errors = watch(page);
  await open(page, "reduce");
  await rebuild(page);
  expect((await snapshot(page)).length, "the bowl has layers").toBeGreaterThan(0);
  expect(await hiddenEarly(page), "every portion shows from the first frame").toEqual([]);
  expect(errors).toEqual([]);
});
