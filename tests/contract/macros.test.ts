// Contract C4, macros.ts (T14). Spec: goal 13 and Macro sanity. Ingredients use per100g x the
// pick's grams from pickGrams (the rounded grams the recipe shows); each sauce scales linearly
// so its components total 40 g. bowlMacros is one bowl, unrounded; roundMacros is display
// rounding (kcal, protein, carbs, fat to integers, fiber to 1 decimal).
import { describe, expect } from "vitest";
import type { Bowl, Macros, Pick, Portion } from "../../src/contracts/domain.ts";
import * as M from "../../src/lib/macros.ts";
import { contractIt } from "./helpers.ts";

const p = (id: string, portion: Portion = "regular"): Pick => ({ id, portion });
const SPICY_MAYO = ["s-kewpie", "s-sriracha", "s-lime"];
const GARLIC_AIOLI = ["s-mayo", "s-lemon", "s-garlic"];
// 150 g jasmine rice + 160 g chicken breast + spicy mayo scaled by 40 / 33.
const SIMPLE: Bowl = {
  base: [p("rice-jasmine")],
  protein: [p("chicken-breast")],
  veg: [],
  sauces: [SPICY_MAYO],
};
const SIMPLE_MACROS: Macros = {
  kcal: 195 + 264 + (109.6 * 40) / 33,
  protein: 4.05 + 49.6 + (0.5 * 40) / 33,
  carbs: 42.3 + 0 + (2.8 * 40) / 33,
  fat: 0.45 + 5.76 + (11.1 * 40) / 33,
  fiber: 0.6 + 0 + (0.2 * 40) / 33,
};
const close = (actual: Macros, expected: Macros) => {
  for (const k of ["kcal", "protein", "carbs", "fat", "fiber"] as const) {
    expect(actual[k], k).toBeCloseTo(expected[k], 6);
  }
};

describe("C4 bowlMacros", () => {
  contractIt(M, "adds per-100 g ingredient macros and the 40 g sauce, unrounded", () => {
    close(M.bowlMacros(SIMPLE), SIMPLE_MACROS);
  });

  contractIt(M, "scales a pick by its portion and uses the rounded pick grams", () => {
    const extra = M.bowlMacros({ ...SIMPLE, protein: [p("chicken-breast", "extra")] });
    // 240 g instead of 160 g chicken breast at 165 kcal per 100 g.
    expect(extra.kcal - SIMPLE_MACROS.kcal).toBeCloseTo(132, 6);
    // Two jasmine rice picks, Light and Regular: 37.5 g rounds to 38 g, plus 75 g = 113 g.
    const split = M.bowlMacros({
      ...SIMPLE,
      base: [p("rice-jasmine", "light"), p("rice-jasmine")],
    });
    expect(split.kcal).toBeCloseTo(SIMPLE_MACROS.kcal - 195 + 113 * 1.3, 6);
  });

  contractIt(M, "adds each sauce independently at 40 g", () => {
    const two = M.bowlMacros({ ...SIMPLE, sauces: [SPICY_MAYO, GARLIC_AIOLI] });
    // Garlic aioli: 94 + 3 + 4.5 kcal over 13.8 + 15 + 3 g, scaled to 40 g.
    expect(two.kcal - SIMPLE_MACROS.kcal).toBeCloseTo((101.5 * 40) / 31.8, 6);
    expect(two.fat - SIMPLE_MACROS.fat).toBeCloseTo((10.3 * 40) / 31.8, 6);
  });
});

describe("C4 roundMacros", () => {
  contractIt(M, "rounds kcal and grams to integers and fiber to 1 decimal", () => {
    expect(M.roundMacros(SIMPLE_MACROS)).toEqual({
      kcal: 592,
      protein: 54,
      carbs: 46,
      fat: 20,
      fiber: 0.8,
    });
  });

  contractIt(M, "rounds halves up", () => {
    expect(M.roundMacros({ kcal: 100.5, protein: 2.5, carbs: 0.5, fat: 9.5, fiber: 2.25 })).toEqual(
      { kcal: 101, protein: 3, carbs: 1, fat: 10, fiber: 2.3 },
    );
  });

  contractIt(M, "returns a new value and leaves its input alone", () => {
    const input: Macros = { kcal: 612.4, protein: 31.6, carbs: 70.2, fat: 18.49, fiber: 6.04 };
    const copy = { ...input };
    const out = M.roundMacros(input);
    expect(out).toEqual({ kcal: 612, protein: 32, carbs: 70, fat: 18, fiber: 6 });
    expect(input).toEqual(copy);
  });
});
