// Review Focus 4 (plan): filters that empty a step or conflict with the bowl. Surprise me must
// still give a valid bowl when no archetype fits, for every filter combination the bar allows,
// and an item the new filters exclude shows up as a conflict instead of leaving the bowl.
import { describe, expect, it } from "vitest";
import type { Allergen, Bowl, Filters } from "../../src/contracts/domain.ts";
import { ALLERGENS } from "../../src/contracts/constants.ts";
import { ARCHETYPES, componentById, ingredientById } from "../../src/data/index.ts";
import { validateBowl } from "../../src/lib/rules.ts";
import { filterConflicts, itemAllowed } from "../../src/lib/filters.ts";
import { mulberry32 } from "../../src/lib/rng.ts";
import { surpriseBowl } from "../../src/lib/surprise.ts";

const DIETS: Filters["diet"][] = ["all", "vegetarian", "vegan"];

// Every part of the bowl exists, is not retired and passes the filters.
function fits(bowl: Bowl, f: Filters): boolean {
  const ids = [...bowl.base, ...bowl.protein, ...bowl.veg].map((p) => ingredientById(p.id));
  const parts = bowl.sauces.flat().map((id) => componentById(id));
  return [...ids, ...parts].every((x) => x !== undefined && !x.retired && itemAllowed(x, f));
}

function allFilterSets(): Filters[] {
  const out: Filters[] = [];
  for (const diet of DIETS) {
    for (let mask = 0; mask < 1 << ALLERGENS.length; mask++) {
      const freeOf: Allergen[] = ALLERGENS.filter((_, i) => (mask >> i) & 1);
      out.push({ diet, freeOf });
    }
  }
  return out;
}

describe("Surprise me under tight filters", () => {
  const tight: Filters = { diet: "vegan", freeOf: ["sesame", "soy", "gluten"] };

  it("builds a valid random bowl when sesame, soy and gluten free meets Vegan", () => {
    expect(ARCHETYPES.some((a) => fits(a.bowl, tight))).toBe(false);
    for (let seed = 1; seed <= 50; seed++) {
      const { bowl, archetype } = surpriseBowl(tight, mulberry32(seed));
      expect(archetype, `seed ${seed}`).toBeNull();
      expect(validateBowl(bowl), `seed ${seed}`).toEqual([]);
      expect(fits(bowl, tight), `seed ${seed}`).toBe(true);
    }
  });

  it("falls through to a random bowl even when the draw asks for an archetype", () => {
    const { bowl, archetype } = surpriseBowl(tight, () => 0.1);
    expect(archetype).toBeNull();
    expect(validateBowl(bowl)).toEqual([]);
    expect(fits(bowl, tight)).toBe(true);
  });

  it("gives a valid, filter-respecting bowl for all 1,536 filter combinations", () => {
    const sets = allFilterSets();
    expect(sets).toHaveLength(1536);
    sets.forEach((f, i) => {
      const { bowl } = surpriseBowl(f, mulberry32(i + 1));
      const label = `${f.diet} free of ${f.freeOf.join(",")}`;
      expect(validateBowl(bowl), label).toEqual([]);
      expect(fits(bowl, f), label).toBe(true);
    });
  });

  it("never hands out the catalog's own archetype objects", () => {
    const { bowl, archetype } = surpriseBowl({ diet: "all", freeOf: [] }, () => 0);
    const source = ARCHETYPES.find((a) => a.slug === archetype);
    expect(bowl).toEqual(source?.bowl);
    expect(bowl).not.toBe(source?.bowl);
    expect(bowl.sauces[0]).not.toBe(source?.bowl.sauces[0]);
  });
});

describe("a new filter that conflicts with the bowl", () => {
  it("keeps the item and names the filtered allergen, or the diet", () => {
    const bowl = ARCHETYPES.find((a) => a.slug === "gochujang-beef")?.bowl as Bowl;
    const f: Filters = { diet: "vegan", freeOf: ["sesame"] };
    const conflicts = filterConflicts(bowl, f);
    // Sesame oil carries sesame; beef, kimchi and honey only break the diet.
    expect(conflicts).toEqual([
      { id: "beef-ground", reasons: ["diet"] },
      { id: "kimchi", reasons: ["diet"] },
      { id: "s-honey", reasons: ["diet"] },
      { id: "s-sesame-oil", reasons: ["sesame"] },
    ]);
  });

  it("prefers the allergen over the diet when an item breaks both", () => {
    const bowl = ARCHETYPES.find((a) => a.slug === "spicy-tuna")?.bowl as Bowl;
    const conflicts = filterConflicts(bowl, { diet: "vegan", freeOf: ["fish", "egg"] });
    expect(conflicts.find((c) => c.id === "tuna")?.reasons).toEqual(["fish"]);
    expect(conflicts.find((c) => c.id === "s-kewpie")?.reasons).toEqual(["egg"]);
  });

  it("lists a component shared by two sauces once", () => {
    const bowl: Bowl = {
      base: [{ id: "rice-jasmine", portion: "regular" }],
      protein: [{ id: "tofu", portion: "regular" }],
      veg: [],
      sauces: [
        ["s-soy", "s-sesame-oil"],
        ["s-tahini", "s-sesame-oil"],
      ],
    };
    const conflicts = filterConflicts(bowl, { diet: "all", freeOf: ["sesame"] });
    expect(conflicts.map((c) => c.id)).toEqual(["s-sesame-oil", "s-tahini"]);
  });
});
