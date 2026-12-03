// The golden file comes from scripts/contract/golden.mjs, a second calculation that never
// imports src/lib. Grams and display macros must agree with it for every archetype.
import { describe, expect, it } from "vitest";
import type { Bowl } from "../../src/contracts/domain.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import { pickGrams } from "../../src/lib/grams.ts";
import { bowlMacros, roundMacros } from "../../src/lib/macros.ts";
import golden from "../contract/golden-archetypes.json" with { type: "json" };

describe("archetype grams and macros", () => {
  it("match the independent golden calculation for every archetype", () => {
    expect(golden.archetypes.map((g) => g.slug)).toEqual(ARCHETYPES.map((a) => a.slug));
    for (const g of golden.archetypes) {
      const bowl = ARCHETYPES.find((a) => a.slug === g.slug)?.bowl;
      if (!bowl) throw new Error(g.slug);
      expect(pickGrams(bowl), g.slug).toEqual(g.grams);
      expect(roundMacros(bowlMacros(bowl)), g.slug).toEqual(g.macros);
    }
  });

  it("adds nothing for an empty sauce and throws on an unknown id", () => {
    const empty: Bowl = { base: [], protein: [], veg: [], sauces: [[]] };
    expect(bowlMacros(empty)).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
    expect(() =>
      bowlMacros({ ...empty, base: [{ id: "not-a-thing", portion: "regular" }] }),
    ).toThrow("not-a-thing");
  });
});
