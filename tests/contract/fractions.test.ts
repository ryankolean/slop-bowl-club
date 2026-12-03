// Contract C4, fractions.ts (T14). Spec: Portions and grams (sauce recipes). Kitchen steps:
// tsp 1/4, tbsp 1/2, cup 1/4, clove 1/2, piece 1/2; never below one step. A sauce's components
// scale together so their grams total 40 per serving.
import { describe, expect } from "vitest";
import { SAUCE_COMPONENTS } from "../../src/data/index.ts";
import * as F from "../../src/lib/fractions.ts";
import { contractIt } from "./helpers.ts";

const SPICY_MAYO = ["s-kewpie", "s-sriracha", "s-lime"];
const YOGURT_RANCH = ["s-yogurt", "s-pickle-brine", "s-dill", "s-garlic", "s-onion-powder"];
const HOT_HONEY = ["s-honey-base", "s-chili-flakes", "s-cider-vinegar"];
const sumGrams = (lines: F.RecipeLine[]) => lines.reduce((g, l) => g + l.grams, 0);

describe("C4 roundAmount", () => {
  contractIt(F, "rounds to the nearest kitchen step for each unit", () => {
    expect(F.roundAmount(1.3, "tsp")).toBe(1.25);
    expect(F.roundAmount(1.3, "tbsp")).toBe(1.5);
    expect(F.roundAmount(0.3, "cup")).toBe(0.25);
    expect(F.roundAmount(1.2, "clove")).toBe(1);
    expect(F.roundAmount(2.3, "piece")).toBe(2.5);
  });

  contractIt(F, "never rounds below one step", () => {
    expect(F.roundAmount(0.05, "tsp")).toBe(0.25);
    expect(F.roundAmount(0.1, "tbsp")).toBe(0.5);
    expect(F.roundAmount(0.01, "cup")).toBe(0.25);
    expect(F.roundAmount(0.1, "clove")).toBe(0.5);
    expect(F.roundAmount(0.1, "piece")).toBe(0.5);
  });

  contractIt(F, "rounds a half step up and keeps exact steps", () => {
    expect(F.roundAmount(1.125, "tsp")).toBe(1.25);
    expect(F.roundAmount(1.25, "tbsp")).toBe(1.5);
    expect(F.roundAmount(2, "tbsp")).toBe(2);
    expect(F.roundAmount(0.75, "cup")).toBe(0.75);
  });
});

describe("C4 formatAmount", () => {
  contractIt(F, "writes 1.5 tbsp as 1 1/2 tbsp (the contract's example)", () => {
    expect(F.formatAmount(1.5, "tbsp")).toBe("1 1/2 tbsp");
  });

  contractIt(F, "writes amounts under one as a bare fraction", () => {
    expect(F.formatAmount(0.25, "tsp")).toBe("1/4 tsp");
    expect(F.formatAmount(0.5, "tsp")).toBe("1/2 tsp");
    expect(F.formatAmount(0.75, "cup")).toBe("3/4 cup");
  });

  contractIt(F, "writes whole amounts without a fraction and mixed amounts with one", () => {
    expect(F.formatAmount(2, "tbsp")).toBe("2 tbsp");
    expect(F.formatAmount(1, "tsp")).toBe("1 tsp");
    expect(F.formatAmount(1.25, "tsp")).toBe("1 1/4 tsp");
    expect(F.formatAmount(2.75, "tsp")).toBe("2 3/4 tsp");
  });
});

describe("C4 sauceRecipe", () => {
  contractIt(F, "scales a sauce so its grams total 40, one line per component in order", () => {
    // Spicy mayo: 12 + 6 + 15 = 33 g, so every amount and weight scales by 40 / 33.
    const lines = F.sauceRecipe(SPICY_MAYO);
    expect(lines.map((l) => l.id)).toEqual(SPICY_MAYO);
    expect(lines.map((l) => [l.name, l.unit])).toEqual([
      ["Kewpie mayo", "tbsp"],
      ["Sriracha", "tsp"],
      ["Lime", "tbsp"],
    ]);
    expect(lines.map((l) => l.amount)).toEqual([1, 1.25, 1]);
    expect(lines.map((l) => l.display)).toEqual(["1 tbsp", "1 1/4 tsp", "1 tbsp"]);
    expect(Math.abs(sumGrams(lines) - 40)).toBeLessThanOrEqual(lines.length * 0.5);
    lines.forEach((l) => {
      const c = SAUCE_COMPONENTS.find((x) => x.id === l.id);
      expect(Math.abs(l.grams - ((c?.grams ?? 0) * 40) / 33)).toBeLessThanOrEqual(0.5);
    });
  });

  contractIt(F, "multiplies every amount by servings (40 g per serving)", () => {
    const lines = F.sauceRecipe(SPICY_MAYO, 2);
    expect(lines.map((l) => l.display)).toEqual(["2 1/2 tbsp", "2 1/2 tsp", "2 1/2 tbsp"]);
    expect(Math.abs(sumGrams(lines) - 80)).toBeLessThanOrEqual(lines.length * 0.5);
    expect(F.sauceRecipe(HOT_HONEY, 2).map((l) => l.display)).toEqual([
      "3 tbsp",
      "1 1/2 tsp",
      "3 tsp",
    ]);
  });

  contractIt(F, "never shows a tiny component as less than one step", () => {
    // Yogurt ranch weighs 89.6 g, so it shrinks: 1/4 tsp onion powder scales to about 0.11 tsp.
    const lines = F.sauceRecipe(YOGURT_RANCH);
    expect(lines.map((l) => l.display)).toEqual([
      "1/4 cup",
      "1/2 tbsp",
      "1/2 tbsp",
      "1/2 clove",
      "1/4 tsp",
    ]);
    expect(F.sauceRecipe(HOT_HONEY).map((l) => l.display)).toEqual([
      "1 1/2 tbsp",
      "3/4 tsp",
      "1 1/2 tsp",
    ]);
  });
});
