// Contract C4, grocery.ts (T14). Spec: goal 16 (Meal prep mode) and Portions and grams. The
// grocery list rolls the bowl into one line per item, grouped Produce, Protein, Pantry, with
// every amount multiplied by servings. Ingredient lines carry pick grams x servings; sauce
// component lines carry the sauce recipe's display amount for those servings.
import { describe, expect } from "vitest";
import type { Bowl, GrocerySection, Pick } from "../../src/contracts/domain.ts";
import { ARCHETYPES, INGREDIENTS, SAUCE_COMPONENTS } from "../../src/data/index.ts";
import { sauceRecipe } from "../../src/lib/fractions.ts";
import * as Gr from "../../src/lib/grocery.ts";
import { contractIt } from "./helpers.ts";

const p = (id: string): Pick => ({ id, portion: "regular" });
const SECTIONS: GrocerySection[] = ["produce", "protein", "pantry"];
const archetype = (slug: string): Bowl => {
  const a = ARCHETYPES.find((x) => x.slug === slug);
  if (!a) throw new Error(slug);
  return a.bowl;
};
const catalog = new Map([...INGREDIENTS, ...SAUCE_COMPONENTS].map((x) => [x.id, x]));

describe("C4 groceryList", () => {
  contractIt(Gr, "lists every item once, grouped Produce, then Protein, then Pantry", () => {
    const bowl = archetype("chipotle-style");
    const lines = Gr.groceryList(bowl, 1);
    const ids = [
      ...[...bowl.base, ...bowl.protein, ...bowl.veg].map((x) => x.id),
      ...bowl.sauces.flat(),
    ];
    expect(lines.map((l) => l.id).sort()).toEqual([...new Set(ids)].sort());
    const order = lines.map((l) => SECTIONS.indexOf(l.section));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    for (const l of lines) {
      expect(l.section, l.id).toBe(catalog.get(l.id)?.grocerySection);
      expect(l.name, l.id).toBe(catalog.get(l.id)?.name);
    }
  });

  contractIt(Gr, "merges a component that two sauces share into one line", () => {
    const bowl: Bowl = {
      base: [p("rice-jasmine")],
      protein: [p("chicken-breast")],
      veg: [],
      sauces: [
        ["s-mayo", "s-chipotle", "s-lime", "s-garlic"],
        ["s-mayo", "s-lemon", "s-garlic"],
      ],
    };
    const ids = Gr.groceryList(bowl, 1).map((l) => l.id);
    expect(ids.filter((id) => id === "s-mayo")).toHaveLength(1);
    expect(ids.filter((id) => id === "s-garlic")).toHaveLength(1);
    expect(ids).toHaveLength(7);
  });

  contractIt(Gr, "multiplies quantities by servings", () => {
    const bowl: Bowl = {
      base: [p("rice-jasmine")],
      protein: [p("chicken-breast")],
      veg: [],
      sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
    };
    const qty = (servings: number, id: string) =>
      Gr.groceryList(bowl, servings).find((l) => l.id === id)?.qty;
    // 160 g chicken breast per bowl.
    expect(qty(1, "chicken-breast")).toContain("160");
    expect(qty(3, "chicken-breast")).toContain("480");
    expect(qty(3, "rice-jasmine")).toContain("450");
    const recipe = sauceRecipe(["s-kewpie", "s-sriracha", "s-lime"], 2);
    expect(qty(2, "s-kewpie")).toBe(recipe[0]?.display);
    expect(qty(2, "s-kewpie")).toBe("2 1/2 tbsp");
  });
});
