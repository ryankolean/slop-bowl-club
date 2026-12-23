// T73: how thick a sauce is, and so how it is drawn. The expected levels are the approved study's own
// tables (docs/superpowers/specs/2026-12-22-sauce-research.md), not a run of the code.
import { describe, expect, it } from "vitest";
import { PRESETS, SAUCE_COMPONENTS } from "../../src/data/index.ts";
import { SAUCE_LEVEL } from "../../src/data/sauceLevels.ts";
import { sauceLevel, sauceLook } from "../../src/lib/sauceLook.ts";

const THICK = ["tzatziki", "yogurt-ranch", "buffalo-ranch"];
const THIN = [
  "teriyaki",
  "honey-garlic",
  "sesame-ginger",
  "orange-glaze",
  "chili-crisp-lime",
  "cilantro-lime",
];

const preset = (id: string) => {
  const p = PRESETS.find((x) => x.id === id);
  if (!p) throw new Error(`no preset ${id}`);
  return p.components;
};

describe("sauce level", () => {
  it("gives every component a level or no vote, and names nothing else", () => {
    expect(Object.keys(SAUCE_LEVEL).sort()).toEqual(SAUCE_COMPONENTS.map((c) => c.id).sort());
    const count = (v: 1 | 2 | 3 | null) => Object.values(SAUCE_LEVEL).filter((x) => x === v).length;
    expect([count(3), count(2), count(null), count(1)]).toEqual([7, 6, 13, 13]);
  });

  it("gives the 20 presets the study's levels: 3 thick, 11 medium, 6 thin", () => {
    expect(PRESETS).toHaveLength(20);
    for (const p of PRESETS) {
      const want = THICK.includes(p.id) ? 3 : THIN.includes(p.id) ? 1 : 2;
      expect(sauceLevel(p.components), p.id).toBe(want);
    }
    expect(PRESETS.filter((p) => sauceLevel(p.components) === 2)).toHaveLength(11);
  });

  it("sends an exact half up: lemon tahini is medium", () => {
    expect(sauceLevel(["s-tahini", "s-lemon"])).toBe(2);
    expect(sauceLevel(preset("lemon-tahini"))).toBe(2);
  });

  it("is medium when nothing votes", () => {
    expect(sauceLevel(["s-garlic"])).toBe(2);
    expect(sauceLevel([])).toBe(2);
    expect(sauceLevel(["not-a-component"])).toBe(2);
  });

  it("ignores component order and duplicates", () => {
    for (const p of PRESETS) {
      const shuffled = [...p.components].reverse();
      const first = p.components[0] ?? "";
      expect(sauceLook([...shuffled, first, first]), p.id).toBe(sauceLook(p.components));
    }
  });
});

describe("sauce look", () => {
  it("mounds a thick spooned sauce and zigzags a thick squeezed one", () => {
    for (const id of THICK) expect(sauceLook(preset(id)), id).toBe("mound");
    expect(sauceLook(["s-kewpie"])).toBe("zigzag");
    expect(sauceLook(["s-ketchup"])).toBe("zigzag");
    expect(sauceLook(["s-sour-cream"])).toBe("mound");
  });

  it("glazes when honey is most of what votes, and blankets with any other medium sauce", () => {
    expect(sauceLook(preset("hot-honey"))).toBe("glaze");
    expect(sauceLook(["s-honey-base"])).toBe("glaze");
    expect(sauceLook(preset("peanut-sauce"))).toBe("blanket");
    expect(sauceLook(preset("salsa-verde"))).toBe("blanket");
    expect(sauceLook(["s-garlic"])).toBe("blanket");
  });

  it("wets with every thin sauce", () => {
    for (const id of THIN) expect(sauceLook(preset(id)), id).toBe("wet");
    expect(sauceLook(["s-soy"])).toBe("wet");
  });
});
