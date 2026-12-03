// Contract C4, derive.ts (T16). deriveBowl is the one call the Reveal, the Worker and the scripts
// use. It must agree with golden-archetypes.json, which scripts/contract/golden.mjs computes
// independently of src/lib. Names are compared once T16 fills them in the golden file.
import { describe, expect } from "vitest";
import type { Bowl, Macros } from "../../src/contracts/domain.ts";
import { ARCHETYPES, PRESETS } from "../../src/data/index.ts";
import { mixColor, sauceStyle } from "../../src/lib/colormix.ts";
import * as D from "../../src/lib/derive.ts";
import { contractIt } from "./helpers.ts";
import golden from "./golden-archetypes.json" with { type: "json" };

// Display rounding from C4 (kcal and grams to integers, fiber to 1 decimal), kept local so this
// file does not lean on macros.ts.
const rounded = (m: Macros): Macros => ({
  kcal: Math.round(m.kcal),
  protein: Math.round(m.protein),
  carbs: Math.round(m.carbs),
  fat: Math.round(m.fat),
  fiber: Math.round(m.fiber * 10) / 10,
});
const bowlOf = (slug: string): Bowl => {
  const a = ARCHETYPES.find((x) => x.slug === slug);
  if (!a) throw new Error(slug);
  return a.bowl;
};

describe("C4 deriveBowl", () => {
  contractIt(D, "matches the golden diet, allergens, mask, family and grams", () => {
    for (const g of golden.archetypes) {
      const d = D.deriveBowl(bowlOf(g.slug));
      expect(
        {
          diet: d.diet,
          allergens: d.allergens,
          mask: d.allergenMask,
          family: d.family,
          grams: d.grams,
        },
        g.slug,
      ).toEqual({
        diet: g.diet,
        allergens: g.allergens,
        mask: g.mask,
        family: g.family,
        grams: g.grams,
      });
    }
  });

  contractIt(D, "matches the golden macros once rounded for display", () => {
    for (const g of golden.archetypes) {
      expect(rounded(D.deriveBowl(bowlOf(g.slug)).macros), g.slug).toEqual(g.macros);
    }
  });

  contractIt(D, "names each sauce, its preset, color and style, and the bowl", () => {
    for (const g of golden.archetypes) {
      const bowl = bowlOf(g.slug);
      const d = D.deriveBowl(bowl);
      expect(
        d.sauces.map((s) => s.name),
        g.slug,
      ).toEqual(g.sauces);
      expect(
        d.sauces.map((s) => s.presetId),
        g.slug,
      ).toEqual(g.sauces.map((name) => PRESETS.find((p) => p.name === name)?.id));
      expect(
        d.sauces.map((s) => [s.color, s.style]),
        g.slug,
      ).toEqual(bowl.sauces.map((s) => [mixColor(s), sauceStyle(s)]));
      // Empty until T16 fills the golden names; then they are frozen.
      if (g.name === "") expect(d.name, g.slug).not.toBe("Untitled slop");
      else expect(d.name, g.slug).toBe(g.name);
    }
  });
});
