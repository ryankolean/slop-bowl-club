import { expect, test, type Page } from "@playwright/test";
import type { Bowl } from "../../src/contracts/domain.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import { encode } from "../../src/lib/codec.ts";
import { sauceLook, type SauceLook } from "../../src/lib/sauceLook.ts";

// T25d (SUMMIT-537): a finished master replay leaves the bowl exactly as the static render draws
// it. Each case loads a shared link (`/s/`, which replays) with full motion and finishes the replay
// three ways: a tap on the Reveal (its timeline to progress 1), a navigation (the registry's
// `finishAll()`), and its natural end. The reference is the same link under reduced motion, where
// the replay jumps to its end on its first frame (the visual baselines are taken that way).
// Playwright's fake clock is installed before load, so GSAP's ticker steps only when the test says.
//
// The parts compared are the ones motion moves: each pick and sauce layer, each base group, shadow
// lift and portion group (the entrance and reflow targets), each portion or base photo and each
// sauce part, with its computed opacity and its box in units of the bowl's width. The photo
// fallback (Review Focus 5) only shows a shape that is always drawn, so it never changes a box.
const FRAME_MS = 16;
// Longer than the 4 s replay cap.
const SETTLE_MS = 6000;
const CLOCK_START = Date.UTC(2026, 11, 4);
const BOX_TOLERANCE = 0.002;

const SNAPSHOT = `(() => {
  const svg = document.querySelector('[data-testid="bowl-stage"] > svg');
  if (!svg) return [];
  const box = svg.getBoundingClientRect();
  const r = (n) => Math.round((n * 1000) / box.width) / 1000;
  const op = (el) => Number(getComputedStyle(el).opacity);
  const parts = '[data-part="base"], [data-part="lift"], [data-part="portion"], [data-part="base-image"], [data-part="portion-image"], [data-part="body"], [data-part="drips"], [data-part="pool"], [data-part="highlight"]';
  return [...svg.querySelectorAll('[data-layer^="floor-"], [data-layer^="wedge-"], [data-layer^="sauce-"]')].flatMap((g) => {
    const name = g.getAttribute("data-layer");
    return [{ name, op: op(g), box: [] }, ...[...g.querySelectorAll(parts)].map((p, i) => {
      const b = p.getBoundingClientRect();
      return { name: name + " " + p.getAttribute("data-part") + " " + i, op: op(p), box: [r(b.x - box.x), r(b.y - box.y), r(b.width), r(b.height)] };
    })];
  });
})()`;

type Part = { name: string; op: number; box: number[] };

const snapshot = (page: Page) => page.evaluate<Part[]>(SNAPSHOT);

/** Each part whose opacity or box differs from the reference, as "name: got vs want". */
function differences(got: Part[], want: Part[]): string[] {
  const out: string[] = [];
  const byName = new Map(got.map((p) => [p.name, p]));
  for (const w of want) {
    const g = byName.get(w.name);
    const off =
      !g ||
      g.op !== w.op ||
      w.box.some((v, i) => Math.abs((g.box[i] ?? Infinity) - v) > BOX_TOLERANCE);
    if (off) out.push(`${w.name}: ${JSON.stringify(g ?? null)} vs ${JSON.stringify(w)}`);
  }
  // Including what a pour adds while it runs: a leftover copy of a part would be one part too many.
  if (got.length !== want.length)
    out.push(`part count ${String(got.length)} vs ${String(want.length)}`);
  return out;
}

async function open(page: Page, code: string, reducedMotion: "reduce" | "no-preference") {
  await page.emulateMedia({ reducedMotion });
  await page.goto(`/s/${code}`);
  const deadline = Date.now() + 20_000;
  while ((await page.getByTestId("bowl-svg").count()) === 0) {
    expect(Date.now(), "the bowl renders").toBeLessThan(deadline);
    await page.clock.runFor(FRAME_MS);
  }
}

/** The same link under reduced motion, in the same tab; the paused clock carries over to later loads. */
async function reference(page: Page, code: string): Promise<Part[]> {
  await page.clock.install({ time: CLOCK_START });
  await page.clock.pauseAt(CLOCK_START + 60_000);
  await open(page, code, "reduce");
  await page.clock.runFor(SETTLE_MS);
  const s = await snapshot(page);
  expect(s.length, "the bowl has layers").toBeGreaterThan(0);
  return s;
}

/** Full motion, 400 ms into the replay, with the replay really mid-way. */
async function midReplay(page: Page, code: string, want: Part[]): Promise<void> {
  await open(page, code, "no-preference");
  await page.clock.runFor(400);
  expect(differences(await snapshot(page), want), "the replay is mid-way").not.toEqual([]);
}

test.describe.configure({ timeout: 60_000 });

// A bowl for every way a sauce pours: the first archetype with that look, or else a bowl made for it.
const pick = (id: string) => ({ id, portion: "regular" as const });
const LOOKS: Record<SauceLook, string> = {
  zigzag: "s-kewpie",
  mound: "s-yogurt",
  blanket: "s-tahini",
  glaze: "s-honey-base",
  wet: "s-soy",
};
const BOWLS = (Object.keys(LOOKS) as SauceLook[]).map((look) => {
  const a = ARCHETYPES.find((x) => x.bowl.sauces.some((s) => sauceLook(s) === look));
  const bowl: Bowl = a?.bowl ?? {
    base: [pick("rice-jasmine")],
    protein: [pick("chicken-thigh")],
    veg: [pick("corn")],
    sauces: [[LOOKS[look]]],
  };
  return { slug: `${a?.slug ?? "a plain bowl"} (${look})`, code: encode(bowl) };
});

for (const { slug, code } of BOWLS) {
  test.describe(`the replay of ${slug} ends at the static bowl`, () => {
    test("after its natural end", async ({ page }) => {
      const want = await reference(page, code);
      await midReplay(page, code, want);
      await page.clock.runFor(SETTLE_MS);
      expect(differences(await snapshot(page), want)).toEqual([]);
    });

    test("after a tap finishes it", async ({ page }) => {
      const want = await reference(page, code);
      await midReplay(page, code, want);
      await page.getByTestId("reveal-name").click();
      await page.clock.runFor(FRAME_MS);
      expect(differences(await snapshot(page), want)).toEqual([]);
    });

    test("after finishAll() on a navigation", async ({ page }) => {
      const want = await reference(page, code);
      await midReplay(page, code, want);
      // An overlay's history entry is a push; the Navigation API reports it and the registry
      // finishes everything. Both engines here have that API.
      expect(await page.evaluate<boolean>(`"navigation" in window`), "Navigation API").toBe(true);
      await page.evaluate(`history.pushState(history.state, "")`);
      await page.clock.runFor(FRAME_MS);
      expect(differences(await snapshot(page), want)).toEqual([]);
    });
  });
}
