// @vitest-environment jsdom
// Contract C7 (docs/factory/contracts.md): labels and durations only. These hold for the T10
// stub (every entrance is the reduced-motion fade) and for the T25 implementation alike.
import { afterEach, describe, expect, it } from "vitest";
import type { Bowl, Form } from "../../src/contracts/domain.ts";
import {
  ENTRANCES,
  SAUCE_ENTRANCE,
  exit,
  finishAll,
  masterReplay,
  play,
} from "../../src/motion/registry.ts";
import type { EntranceCtx } from "../../src/motion/types.ts";

const SVG = "http://www.w3.org/2000/svg";
const FORMS: Form[] = ["grain", "chunk", "slice", "shred", "round", "floret"];
const REDUCED_SECONDS = 0.15;

const layer = (): SVGGElement => document.createElementNS(SVG, "g");

function ctx(form: Form, reduced: boolean): EntranceCtx {
  return {
    layer: layer(),
    itemId: "test-item",
    form,
    portion: "regular",
    spot: { index: 0, x: 600, y: 330, rot: 30, size: 400 },
    reduced,
  };
}

const bowl: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-breast", portion: "extra" }],
  veg: [
    { id: "broccoli", portion: "regular" },
    { id: "corn", portion: "light" },
  ],
  sauces: [["s-mayo", "s-sriracha"], ["s-soy"]],
};

afterEach(() => {
  finishAll();
});

describe("C7 entrances", () => {
  it("every form has an entrance", () => {
    expect(Object.keys(ENTRANCES).sort()).toEqual([...FORMS].sort());
  });

  it("each entrance has the labels land and settle, in order, and ends at end", () => {
    for (const form of FORMS) {
      for (const reduced of [false, true]) {
        const tl = ENTRANCES[form](ctx(form, reduced)).pause();
        const { land, settle, end } = tl.labels;
        expect(land, `${form} land`).toBeTypeOf("number");
        expect(settle, `${form} settle`).toBeTypeOf("number");
        expect(end, `${form} end`).toBeTypeOf("number");
        expect(land).toBeLessThanOrEqual(settle ?? Number.NaN);
        expect(settle).toBeLessThanOrEqual(end ?? Number.NaN);
        expect(end).toBeCloseTo(tl.duration(), 6);
      }
    }
  });

  it("a set-down's move settles within 700 ms and its tail adds at most 600 ms", () => {
    // Soft, glossy, both and neither, across spots, so the seeded ±8% is covered.
    for (const form of FORMS) {
      for (const itemId of ["eggs", "tofu", "chicken-thigh", "broccoli"]) {
        for (let index = 0; index < 8; index++) {
          const c = { ...ctx(form, false), itemId, spot: { index, x: 600, y: 330, rot: 30, size: 400 } };
          const { settle, end } = ENTRANCES[form](c).pause().labels;
          expect(settle, `${form} ${itemId} ${String(index)} settle`).toBeLessThanOrEqual(0.7);
          expect((end ?? 0) - (settle ?? 0), `${form} ${itemId} tail`).toBeLessThanOrEqual(0.6 + 1e-9);
        }
      }
    }
  });

  it("under reduced motion every entrance is a single 150 ms fade", () => {
    for (const form of FORMS) {
      const tl = ENTRANCES[form](ctx(form, true)).pause();
      expect(tl.duration()).toBeCloseTo(REDUCED_SECONDS, 6);
    }
  });

  it("under reduced motion both sauce entrances are a single 150 ms fade", () => {
    for (const style of ["drizzle", "dollop"] as const) {
      const tl = SAUCE_ENTRANCE[style](layer(), "#c8321f", true).pause();
      expect(tl.duration()).toBeCloseTo(REDUCED_SECONDS, 6);
    }
  });
});

describe("C7 master replay", () => {
  const root = (): SVGSVGElement => document.createElementNS(SVG, "svg");

  it("is capped at 4 seconds", () => {
    const tl = masterReplay(root(), bowl, { maxSeconds: 4, reduced: false }).pause();
    expect(tl.duration()).toBeLessThanOrEqual(4);
  });

  it("jumps to the end under reduced motion", () => {
    const tl = masterReplay(root(), bowl, { maxSeconds: 4, reduced: true });
    expect(tl.time()).toBeCloseTo(tl.duration(), 6);
  });
});

describe("C7 registry", () => {
  it("finishAll sets every registered timeline to progress 1", () => {
    const a = ENTRANCES.chunk(ctx("chunk", false));
    const b = SAUCE_ENTRANCE.drizzle(layer(), "#c8321f", false);
    play("protein:test-a", a);
    play("sauce:0", b);
    finishAll();
    expect(a.progress()).toBe(1);
    expect(b.progress()).toBe(1);
  });

  it("exit resolves for a registered key and for an unknown key", async () => {
    play("veg:test-b", ENTRANCES.floret(ctx("floret", true)));
    await expect(exit("veg:test-b")).resolves.toBeUndefined();
    await expect(exit("veg:never-played")).resolves.toBeUndefined();
  });
});
