// Contract C4, filters.ts (T16). Filter semantics (docs/factory/contracts.md C4, spec Diet and
// allergens): diet vegan allows vegan items only; vegetarian allows vegan and vegetarian; all
// allows everything. freeOf excludes any item carrying a listed allergen. A preset is allowed
// only if all its components are. filterConflicts lists bowl items a filter excludes, with the
// filtered allergens they carry, or ["diet"].
import { describe, expect } from "vitest";
import type { Allergen, Bowl, Filters } from "../../src/contracts/domain.ts";
import { ARCHETYPES, INGREDIENTS, PRESETS, SAUCE_COMPONENTS } from "../../src/data/index.ts";
import * as F from "../../src/lib/filters.ts";
import { contractIt } from "./helpers.ts";

const NONE: Filters = { diet: "all", freeOf: [] };
const item = (id: string) => {
  const x = [...INGREDIENTS, ...SAUCE_COMPONENTS].find((i) => i.id === id);
  if (!x) throw new Error(id);
  return x;
};
const preset = (id: string) => {
  const x = PRESETS.find((p) => p.id === id);
  if (!x) throw new Error(id);
  return x;
};
const archetype = (slug: string): Bowl => {
  const a = ARCHETYPES.find((x) => x.slug === slug);
  if (!a) throw new Error(slug);
  return a.bowl;
};
const allowed = (ids: string[], f: Filters) => ids.map((id) => F.itemAllowed(item(id), f));
const sorted = (c: { id: string; reasons: Allergen[] | ["diet"] }[]) =>
  c
    .map((x) => ({ id: x.id, reasons: [...x.reasons].sort() }))
    .sort((a, b) => a.id.localeCompare(b.id));

describe("C4 itemAllowed", () => {
  contractIt(F, "allows everything with no filters, and only vegan items for vegan", () => {
    for (const x of [...INGREDIENTS, ...SAUCE_COMPONENTS]) {
      expect(F.itemAllowed(x, NONE), x.id).toBe(true);
      expect(F.itemAllowed(x, { diet: "vegan", freeOf: [] }), x.id).toBe(x.diet === "vegan");
    }
  });

  contractIt(F, "lets vegetarian keep vegan and vegetarian items", () => {
    const f: Filters = { diet: "vegetarian", freeOf: [] };
    expect(allowed(["tofu", "eggs", "paneer", "s-honey", "s-kewpie"], f)).toEqual([
      true,
      true,
      true,
      true,
      true,
    ]);
    expect(allowed(["chicken-breast", "salmon", "kimchi"], f)).toEqual([false, false, false]);
  });

  contractIt(F, "excludes any item carrying a freeOf allergen", () => {
    const f: Filters = { diet: "all", freeOf: ["gluten", "sesame"] };
    expect(allowed(["couscous", "seitan", "s-soy", "s-tahini", "s-sesame-oil"], f)).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(allowed(["rice-jasmine", "tofu", "s-mayo"], f)).toEqual([true, true, true]);
  });
});

describe("C4 presetAllowed", () => {
  contractIt(F, "needs every component to be allowed under a diet", () => {
    const vegan: Filters = { diet: "vegan", freeOf: [] };
    expect(F.presetAllowed(preset("salsa-verde"), vegan)).toBe(true);
    expect(F.presetAllowed(preset("spicy-mayo"), vegan)).toBe(false);
    expect(F.presetAllowed(preset("teriyaki"), vegan)).toBe(false); // honey
  });

  contractIt(F, "drops a preset when one component carries a freeOf allergen", () => {
    const f: Filters = { diet: "all", freeOf: ["sesame"] };
    expect(F.presetAllowed(preset("gochujang-mayo"), f)).toBe(false); // sesame oil
    expect(F.presetAllowed(preset("garlic-aioli"), f)).toBe(true);
  });

  contractIt(F, "allows vegetarian presets for vegetarian and everything with no filters", () => {
    const veg: Filters = { diet: "vegetarian", freeOf: [] };
    expect(F.presetAllowed(preset("hot-honey"), veg)).toBe(true);
    expect(PRESETS.every((x) => F.presetAllowed(x, NONE))).toBe(true);
    expect(F.presetAllowed(preset("hot-honey"), { diet: "vegan", freeOf: [] })).toBe(false);
  });
});

describe("C4 filterConflicts", () => {
  contractIt(F, "names each excluded item with the filtered allergens it carries", () => {
    const f: Filters = { diet: "all", freeOf: ["fish", "soy"] };
    expect(sorted(F.filterConflicts(archetype("spicy-tuna"), f))).toEqual([
      { id: "edamame", reasons: ["soy"] },
      { id: "tuna", reasons: ["fish"] },
    ]);
  });

  contractIt(F, "gives ['diet'] for an item the diet excludes, sauce components included", () => {
    const f: Filters = { diet: "vegan", freeOf: [] };
    // Chipotle-style: chicken thigh (omni), sour cream and honey (vegetarian).
    expect(sorted(F.filterConflicts(archetype("chipotle-style"), f))).toEqual([
      { id: "chicken-thigh", reasons: ["diet"] },
      { id: "s-honey", reasons: ["diet"] },
      { id: "s-sour-cream", reasons: ["diet"] },
    ]);
  });

  contractIt(F, "is empty when the filters exclude nothing in the bowl", () => {
    expect(F.filterConflicts(archetype("gochujang-beef"), NONE)).toEqual([]);
    expect(F.filterConflicts(archetype("hot-honey"), { diet: "all", freeOf: ["peanut"] })).toEqual(
      [],
    );
    expect(
      sorted(
        F.filterConflicts(archetype("gochujang-beef"), { diet: "all", freeOf: ["shellfish"] }),
      ),
    ).toEqual([{ id: "kimchi", reasons: ["shellfish"] }]);
  });
});
