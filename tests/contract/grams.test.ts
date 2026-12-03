// Contract C4, grams.ts (T14). Spec: Portions and grams. Category totals come from C1
// CATEGORY_GRAMS (base 150, protein 160, veg 120); each total is split equally across the
// step's picks, scaled by the portion multiplier, then Math.round (0.5 rounds up).
import { describe, expect } from "vitest";
import type { Bowl, Pick, Portion } from "../../src/contracts/domain.ts";
import * as G from "../../src/lib/grams.ts";
import { contractIt } from "./helpers.ts";

const p = (id: string, portion: Portion = "regular"): Pick => ({ id, portion });
const bowl = (b: Partial<Bowl>): Bowl => ({ base: [], protein: [], veg: [], sauces: [], ...b });
const SAUCE = ["s-kewpie", "s-sriracha", "s-lime"];

describe("C4 pickGrams", () => {
  contractIt(G, "gives two bases, one Extra, [113, 75] (the spec's example)", () => {
    const b = bowl({
      base: [p("rice-jasmine", "extra"), p("rice-brown")],
      protein: [p("chicken-breast")],
      sauces: [SAUCE],
    });
    expect(G.pickGrams(b).base).toEqual([113, 75]);
  });

  contractIt(G, "gives a single Regular pick its whole category total", () => {
    const b = bowl({
      base: [p("rice-jasmine")],
      protein: [p("tofu")],
      veg: [p("corn"), p("romaine"), p("cucumber")],
      sauces: [SAUCE],
    });
    expect(G.pickGrams(b)).toEqual({ base: [150], protein: [160], veg: [40, 40, 40] });
  });

  contractIt(G, "rounds half grams up and keeps pick order", () => {
    const b = bowl({
      base: [p("rice-jasmine", "light"), p("quinoa")],
      protein: [p("tofu", "extra"), p("eggs", "light")],
      veg: [p("corn", "extra"), p("romaine", "light"), p("cucumber"), p("broccoli")],
      sauces: [SAUCE],
    });
    // 75 x 0.5 = 37.5 -> 38; 80 x 1.5 = 120; 80 x 0.5 = 40; 30 x 1.5 = 45; 30 x 0.5 = 15.
    expect(G.pickGrams(b)).toEqual({
      base: [38, 75],
      protein: [120, 40],
      veg: [45, 15, 30, 30],
    });
  });

  contractIt(G, "returns an empty list for a step with no picks (a partial bowl)", () => {
    const b = bowl({ base: [p("couscous")] });
    expect(G.pickGrams(b)).toEqual({ base: [150], protein: [], veg: [] });
  });
});
