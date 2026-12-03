import { describe, expect, it } from "vitest";
import { formatAmount, roundAmount, sauceRecipe } from "../../src/lib/fractions.ts";

describe("kitchen amounts", () => {
  it("pluralizes cloves and pieces above one, never spoons or cups", () => {
    expect(formatAmount(1, "clove")).toBe("1 clove");
    expect(formatAmount(2, "clove")).toBe("2 cloves");
    expect(formatAmount(1.5, "piece")).toBe("1 1/2 pieces");
    expect(formatAmount(0.5, "piece")).toBe("1/2 piece");
    expect(formatAmount(3, "tbsp")).toBe("3 tbsp");
  });

  it("rounds a half step up even with floating point noise", () => {
    expect(roundAmount(1.1249999999999, "tsp")).toBe(1.25);
    expect(roundAmount(0.37499999999, "cup")).toBe(0.5);
  });

  it("gives an empty recipe for an empty sauce", () => {
    expect(sauceRecipe([])).toEqual([]);
  });

  it("scales by servings before rounding, not after", () => {
    // Kewpie in spicy mayo: 1 tbsp x 40 / 33 = 1.21 tbsp; rounding first would double to 2.
    expect(sauceRecipe(["s-kewpie", "s-sriracha", "s-lime"], 2)[0]?.amount).toBe(2.5);
  });
});
