import { expect, test, type Page } from "@playwright/test";
import type { Bowl } from "../../src/contracts/domain.ts";
import { encode } from "../../src/lib/codec.ts";
import { tapCard } from "./support/cards.ts";

// T30d, Review Focus 1: rapid or interrupting input during motion. Picking, unpicking and repicking
// inside one entrance, or tapping Next or a tab mid-entrance or mid-replay, must leave one layer per
// pick, no orphan portion nodes, and the bowl in its `finishAll()` state: every pick layer, base and
// portion fully opaque and where a bowl drawn without motion puts it, with nothing still moving.
// Full motion for real: the pages run on `/build` and `/s/:code` (never the fixture route, which
// forces reduced motion) with the reduced-motion media query off. Playwright's fake clock is
// installed before load, so GSAP's ticker, the 300 ms decode cap and the animation frames all step
// only when the test says, the same way in headless Chromium and WebKit.
const FRAME_MS = 16;
// Past the 300 ms decode cap, so a new pick's entrance has started.
const ENTRANCE_STARTED_MS = 400;
// Longer than any entrance, exit or the 4 s replay.
const SETTLE_MS = 6000;

type Part = { part: string; op: number; x: number; y: number; w: number; h: number };
type Layer = {
  layer: string;
  key: string;
  item: string;
  leaving: boolean;
  op: number;
  parts: Part[];
};

// Every pick and sauce layer in the bowl, with the computed opacity of the layer and of each base,
// shadow lift and portion (the groups motion moves), and each part's box in units of the bowl's width, so two bowls drawn at
// different sizes compare. The steam layer is left out: its idle loop never finishes by design.
const SNAPSHOT = `(() => {
  const svg = document.querySelector('[data-testid="bowl-stage"] > svg');
  if (!svg) return null;
  const box = svg.getBoundingClientRect();
  const r = (n) => Math.round(n * 1000) / 1000;
  const op = (el) => Number(getComputedStyle(el).opacity);
  return [...svg.querySelectorAll('[data-layer^="floor-"], [data-layer^="wedge-"], [data-layer^="sauce-"]')].map((g) => ({
    layer: g.getAttribute("data-layer"),
    key: g.getAttribute("data-key") || "",
    item: g.getAttribute("data-item") || "",
    leaving: g.getAttribute("data-leaving") === "true",
    op: op(g),
    parts: [...g.querySelectorAll('[data-part="base"], [data-part="lift"], [data-part="portion"]')].map((p) => {
      const b = p.getBoundingClientRect();
      return {
        part: p.getAttribute("data-part"),
        op: op(p),
        x: r((b.x - box.x) / box.width),
        y: r((b.y - box.y) / box.width),
        w: r(b.width / box.width),
        h: r(b.height / box.width),
      };
    }),
  }));
})()`;

async function snapshot(page: Page): Promise<Layer[]> {
  const s = await page.evaluate<Layer[] | null>(SNAPSHOT);
  expect(s, "the bowl svg is on the page").not.toBeNull();
  return s ?? [];
}

const portions = (s: Layer[]) => s.flatMap((l) => l.parts.filter((p) => p.part === "portion"));

/** Asserts the bowl is in its finished state, with each pick drawn once. */
function expectFinished(s: Layer[], picks: string[]): void {
  expect(
    s.filter((l) => l.leaving),
    "no layer is still leaving",
  ).toEqual([]);
  const items = s.filter((l) => l.item).map((l) => l.item);
  expect(items.toSorted(), "one layer per pick").toEqual(picks.toSorted());
  for (const l of s) {
    expect(l.op, `${l.layer} opacity`).toBe(1);
    for (const p of l.parts) expect(p.op, `${l.layer} ${p.part} opacity`).toBe(1);
  }
}

/**
 * The same bowl drawn with no motion at all: a fresh `/build` in the same tab restores the draft
 * and shows it as it is on its first render. Not a reload: after a Remix the address is still the
 * shared link, which would play the replay again.
 */
async function reference(page: Page): Promise<Layer[]> {
  const picks = (await snapshot(page)).filter((l) => l.item && !l.leaving).map((l) => l.item);
  await expect
    .poll(() => page.evaluate<number>("window.__fetching"), { message: "fetches finished" })
    .toBe(0);
  await page.goto("/build");
  await settleLoad(page);
  const s = await snapshot(page);
  expectFinished(s, picks);
  return s;
}

const BOX_TOLERANCE = 0.002;

/** Same layers, same parts, each part in the same place (within 0.2 % of the bowl's width). */
function expectSameBowl(actual: Layer[], expected: Layer[]): void {
  const byKey = (s: Layer[]) => new Map(s.map((l) => [l.key, l]));
  const a = byKey(actual);
  const e = byKey(expected);
  expect([...a.keys()].toSorted()).toEqual([...e.keys()].toSorted());
  expect(portions(actual).length, "no orphan or missing portion nodes").toBe(
    portions(expected).length,
  );
  for (const [key, want] of e) {
    const got = a.get(key);
    expect(got?.parts.length, `${key} part count`).toBe(want.parts.length);
    want.parts.forEach((p, i) => {
      const q = got?.parts[i];
      for (const k of ["x", "y", "w", "h"] as const) {
        expect(
          Math.abs((q?.[k] ?? Infinity) - p[k]),
          `${key} ${p.part} ${String(i)} ${k}`,
        ).toBeLessThanOrEqual(BOX_TOLERANCE);
      }
    });
  }
}

/**
 * True when some part of `item` (every pick when omitted) is not at its finished opacity or place
 * in `done`: the motion was really mid-flight when the snapshot was taken, so a test that then
 * interrupts it is not passing on a bowl that had already settled.
 */
function inFlight(s: Layer[], done: Layer[], item?: string): boolean {
  const want = new Map(done.map((l) => [l.key, l]));
  return s
    .filter((l) => !l.leaving && (item === undefined || l.item === item))
    .some((l) => {
      const d = want.get(l.key);
      if (!d || l.op < 1) return true;
      return l.parts.some((p, i) => {
        const q = d.parts[i];
        if (!q || p.op < 1) return true;
        return (["x", "y", "w", "h"] as const).some((k) => Math.abs(p[k] - q[k]) > BOX_TOLERANCE);
      });
    });
}

const leavingCount = (s: Layer[], item: string) =>
  s.filter((l) => l.leaving && l.item === item).length;

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

// Image decodes take 250 ms of the fake clock (under the 300 ms cap) instead of whatever real time
// the browser needs, so every entrance starts at the same fake time in both browsers.
const FAKE_DECODE = `
  HTMLImageElement.prototype.decode = function () {
    return new Promise((r) => setTimeout(r, 250));
  };
`;

const CLOCK_START = Date.UTC(2026, 11, 4);

// The page loads over the real network while the fake clock moves only when a test says, so two
// races are closed here by waiting on the page instead of on time:
// - A portion or base photo's dominant-color fallback (Review Focus 5, PILE_FALLBACK_MS in
//   src/art/layers.tsx) is a 300 ms timer on the fake clock. Jumping past it before the photo's load
//   event arrives shows the fallback shape, so the two bowls would not paint alike. Time moves only
//   once every photo has loaded or failed.
// - The Reveal warms the image cards in idle time after its intro (src/share/index.ts), fetching
//   each photo once. Leaving the page while one of those fetches runs makes WebKit log a console
//   error ("... due to access control checks."), so the reference waits for the page's fetches to finish.
const TRACK_LOADS = `
  window.__photos = new WeakMap();
  const settled = (e) => {
    if (e.target instanceof SVGImageElement) window.__photos.set(e.target, e.target.getAttribute("href"));
  };
  document.addEventListener("load", settled, true);
  document.addEventListener("error", settled, true);
  window.__fetching = 0;
  const fetch = window.fetch;
  window.fetch = function (...args) {
    window.__fetching += 1;
    const res = fetch.apply(this, args);
    // Done once the whole body is in, not just the headers.
    res
      .then((r) => r.clone().arrayBuffer())
      .catch(() => undefined)
      .finally(() => {
        window.__fetching -= 1;
      });
    return res;
  };
`;

const PHOTOS_PENDING = `[...document.querySelectorAll('[data-part="portion-image"], [data-part="base-image"]')]
  .filter((el) => window.__photos.get(el) !== el.getAttribute("href")).length`;

// Under the 300 ms fallback, so a photo mounted partway through a long run is waited for too.
const PHOTO_GATE_MS = 200;

/**
 * Advances the paused fake clock, at most PHOTO_GATE_MS at a time, each step once the bowl photos
 * have loaded. Polled from the test, since the page's own timers and animation frames are the fake
 * ones.
 */
async function runFor(page: Page, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= PHOTO_GATE_MS) {
    await expect
      .poll(() => page.evaluate<number>(PHOTOS_PENDING), { message: "bowl photos loaded" })
      .toBe(0);
    await page.clock.runFor(Math.min(left, PHOTO_GATE_MS));
  }
}

async function open(page: Page, path: string): Promise<void> {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(FAKE_DECODE);
  await page.addInitScript(TRACK_LOADS);
  // Installed and paused before load, so GSAP's ticker, timers and animation frames all follow it
  // and time moves only by `runFor`: the real time a slow runner spends loading never counts.
  await page.clock.install({ time: CLOCK_START });
  // The installed clock runs until paused, so pause well ahead of it; no page has loaded yet, so
  // the jump fires nothing.
  await page.clock.pauseAt(CLOCK_START + 60_000);
  await page.goto(path);
  await settleLoad(page);
}

// Each frame of `settleLoad` is a round trip to the browser, which a loaded runner slows down.
test.describe.configure({ timeout: 60_000 });

/**
 * The page needs timer turns to render (React holds a Suspense reveal for 300 ms), so step the
 * paused clock one frame at a time until the bowl is on the page: whatever motion starts on mount
 * then begins within one frame of the same fake time, however slow the runner.
 */
async function settleLoad(page: Page): Promise<void> {
  const deadline = Date.now() + 20_000;
  while ((await page.getByTestId("bowl-svg").count()) === 0) {
    expect(Date.now(), "the bowl renders").toBeLessThan(deadline);
    await page.clock.runFor(FRAME_MS);
  }
}

const card = (page: Page, id: string) => page.getByTestId(`card-${id}-body`);

// A card below the grid's fold (quinoa at 375 x 812) scrolls the grid on its click, which collapses
// the bowl zone and moves the card between the press and the release, so the tap is lost. The T30g
// helper scrolls first and taps once the zone has settled.
async function tap(page: Page, id: string, pressed: boolean): Promise<void> {
  await tapCard(page, id);
  await expect(card(page, id)).toHaveAttribute("aria-pressed", String(pressed));
}

async function frames(page: Page, n: number): Promise<void> {
  await runFor(page, n * FRAME_MS);
}

test.describe("picks inside one entrance", () => {
  test("pick, unpick and repick before the entrance starts leaves one wedge", async ({ page }) => {
    const errors = watch(page);
    await open(page, "/build");
    await tap(page, "rice-jasmine", true);
    await frames(page, 2);
    const first = await snapshot(page);
    await tap(page, "rice-jasmine", false);
    await frames(page, 2);
    await tap(page, "rice-jasmine", true);
    await frames(page, 2);
    const again = await snapshot(page);
    await runFor(page, SETTLE_MS);
    const s = await snapshot(page);
    expectFinished(s, ["rice-jasmine"]);
    const ref = await reference(page);
    expectSameBowl(s, ref);
    expect(inFlight(first, ref, "rice-jasmine"), "the first pick had not finished").toBe(true);
    expect(inFlight(again, ref, "rice-jasmine"), "the repick had not finished").toBe(true);
    expect(errors).toEqual([]);
  });

  test("unpick mid-entrance and repick mid-exit leaves one wedge", async ({ page }) => {
    const errors = watch(page);
    await open(page, "/build");
    await tap(page, "rice-jasmine", true);
    await page.getByTestId("actionbar-next").click();
    await expect(page.getByTestId("tab-protein")).toHaveAttribute("aria-selected", "true");
    await runFor(page, SETTLE_MS);

    await tap(page, "chicken-thigh", true);
    await runFor(page, ENTRANCE_STARTED_MS);
    const entering = await snapshot(page);
    await tap(page, "chicken-thigh", false);
    await frames(page, 3);
    const exiting = await snapshot(page);
    await tap(page, "chicken-thigh", true);
    await frames(page, 3);
    await tap(page, "chicken-thigh", false);
    await frames(page, 3);
    await tap(page, "chicken-thigh", true);
    await runFor(page, SETTLE_MS);

    const s = await snapshot(page);
    expectFinished(s, ["rice-jasmine", "chicken-thigh"]);
    const ref = await reference(page);
    expectSameBowl(s, ref);
    expect(inFlight(entering, ref, "chicken-thigh"), "unpicked mid-entrance").toBe(true);
    expect(leavingCount(exiting, "chicken-thigh"), "repicked mid-exit").toBe(1);
    expect(errors).toEqual([]);
  });

  test("quick picks on one step each finish in place", async ({ page }) => {
    const errors = watch(page);
    await open(page, "/build");
    await tap(page, "rice-jasmine", true);
    await page.getByTestId("tab-veg").click();
    await expect(page.getByTestId("tab-veg")).toHaveAttribute("aria-selected", "true");
    for (const id of ["broccoli", "corn", "edamame", "kimchi"]) {
      await tap(page, id, true);
      await frames(page, 2);
    }
    // Unpick one mid-entrance while the others are still running.
    await runFor(page, ENTRANCE_STARTED_MS);
    const entering = await snapshot(page);
    await tap(page, "corn", false);
    await frames(page, 2);
    await tap(page, "corn", true);
    await runFor(page, SETTLE_MS);

    const s = await snapshot(page);
    expectFinished(s, ["rice-jasmine", "broccoli", "corn", "edamame", "kimchi"]);
    const ref = await reference(page);
    expectSameBowl(s, ref);
    expect(inFlight(entering, ref, "corn"), "corn unpicked mid-entrance").toBe(true);
    expect(errors).toEqual([]);
  });
});

test.describe("navigation mid-entrance", () => {
  for (const how of ["Next", "a tab"] as const) {
    test(`${how} mid-entrance finishes the bowl at once`, async ({ page }) => {
      const errors = watch(page);
      await open(page, "/build");
      await tap(page, "rice-jasmine", true);
      await tap(page, "quinoa", true);
      await runFor(page, ENTRANCE_STARTED_MS);
      const entering = await snapshot(page);
      if (how === "Next") await page.getByTestId("actionbar-next").click();
      else await page.getByTestId("tab-veg").click();
      await expect(page.getByTestId(how === "Next" ? "tab-protein" : "tab-veg")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      // One frame after the tap, with no time for the entrance to have run on its own.
      await frames(page, 1);
      const now = await snapshot(page);
      expectFinished(now, ["rice-jasmine", "quinoa"]);
      // Nothing is still moving.
      await runFor(page, SETTLE_MS);
      expectSameBowl(await snapshot(page), now);
      const ref = await reference(page);
      expectSameBowl(now, ref);
      expect(inFlight(entering, ref, "quinoa"), "quinoa was mid-entrance").toBe(true);
      expect(errors).toEqual([]);
    });
  }
});

const SHARED: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "extra" }],
  veg: [
    { id: "broccoli", portion: "regular" },
    { id: "corn", portion: "regular" },
  ],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};
const SHARED_PICKS = ["rice-jasmine", "chicken-thigh", "broccoli", "corn"];

test.describe("input mid-replay", () => {
  // The shared link plays the master replay (capped at 4 s); each case interrupts it 400 ms in,
  // before the later wedges have landed.
  async function midReplay(page: Page): Promise<Layer[]> {
    await open(page, `/s/${encode(SHARED)}`);
    await expect(page.getByTestId("reveal")).toBeVisible();
    await runFor(page, 400);
    return snapshot(page);
  }

  async function expectBuilderFinished(page: Page, step: string, mid: Layer[]): Promise<void> {
    await expect(page.getByTestId(`tab-${step}`)).toHaveAttribute("aria-selected", "true");
    await frames(page, 1);
    const now = await snapshot(page);
    expectFinished(now, SHARED_PICKS);
    await runFor(page, SETTLE_MS);
    expectSameBowl(await snapshot(page), now);
    const ref = await reference(page);
    expectSameBowl(now, ref);
    expect(inFlight(mid, ref), "the replay was mid-way").toBe(true);
  }

  // The Remix cases pin the outcome the user sees: leaving the Reveal unmounts it, and its cleanup
  // finishes the replay, so they hold whichever path does the finishing. The legend case below keeps
  // the Reveal mounted, so only the navigation `finishAll()` can finish it there.
  test("Remix from the keyboard, then a tab, lands on a finished bowl", async ({ page }) => {
    const errors = watch(page);
    const mid = await midReplay(page);
    // From the keyboard there is no pointer-down, so the Reveal's tap-to-finish never runs.
    await page.getByTestId("reveal-remix").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("grid")).toBeVisible();
    await page.getByTestId("tab-veg").click();
    await expectBuilderFinished(page, "veg", mid);
    expect(errors).toEqual([]);
  });

  test("Remix by tap, then Next, lands on a finished bowl", async ({ page }) => {
    const errors = watch(page);
    const mid = await midReplay(page);
    await page.getByTestId("reveal-remix").click();
    await expect(page.getByTestId("grid")).toBeVisible();
    await page.getByTestId("tab-base").click();
    await page.getByTestId("actionbar-next").click();
    await expectBuilderFinished(page, "protein", mid);
    expect(errors).toEqual([]);
  });

  test("opening the legend from the keyboard finishes the replay in place", async ({ page }) => {
    const errors = watch(page);
    const mid = await midReplay(page);
    // No pointer-down and no unmount: the overlay's history entry is the navigation input.
    await page.getByTestId("reveal-legend").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("reveal")).toBeVisible();
    await expect(
      page.getByTestId("popover-legend").or(page.getByTestId("sheet-legend")),
    ).toBeVisible();
    await frames(page, 1);
    const now = await snapshot(page);
    expectFinished(now, SHARED_PICKS);
    await runFor(page, SETTLE_MS);
    expectSameBowl(await snapshot(page), now);
    const ref = await reference(page);
    expectSameBowl(now, ref);
    expect(inFlight(mid, ref), "the replay was mid-way").toBe(true);
    expect(errors).toEqual([]);
  });

  test("a tap on the Reveal finishes the replay where it stands", async ({ page }) => {
    const errors = watch(page);
    const mid = await midReplay(page);
    await page.getByTestId("reveal-summary").click();
    await frames(page, 1);
    const now = await snapshot(page);
    expectFinished(now, SHARED_PICKS);
    await runFor(page, SETTLE_MS);
    expectSameBowl(await snapshot(page), now);
    const ref = await reference(page);
    expectSameBowl(now, ref);
    expect(inFlight(mid, ref), "the replay was mid-way").toBe(true);
    expect(errors).toEqual([]);
  });
});
