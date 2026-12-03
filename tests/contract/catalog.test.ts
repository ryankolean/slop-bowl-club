// Contract C2 (docs/factory/contracts.md): catalog and registry invariants.
import { describe, expect, it } from "vitest";
import {
  ALLERGENS,
  MAX_SAUCE_COMPONENTS,
  PORTION_MULT,
  PROTEIN_FAMILIES,
  SELECTION,
  SLOT_LIMITS,
} from "../../src/contracts/constants.ts";
import type {
  Bowl,
  Diet,
  Form,
  FoodType,
  GrocerySection,
  Macros,
  Sauce,
  Slot,
  Step,
} from "../../src/contracts/domain.ts";
import {
  ARCHETYPES,
  INGREDIENTS,
  PRESETS,
  REGISTRY,
  SAUCE_COMPONENTS,
  CHECKED,
  SOURCES,
  componentById,
  ingredientById,
  itemByCode,
} from "../../src/data/index.ts";

import lockJson from "./registry.lock.json";

const lock: { code: number; id: string; kind: string }[] = lockJson;
// Vite lists the placeholder files at transform time, so the test needs no Node fs.
const placeholderNames = (paths: string[], ext: string): string[] =>
  paths.map((p) => p.slice(p.lastIndexOf("/") + 1, -ext.length));
const ingredientFiles = placeholderNames(
  Object.keys(import.meta.glob("../../src/art/placeholders/*.webp")),
  ".webp",
).filter((f) => f !== "bowl" && f !== "linen");
const sauceFiles = placeholderNames(
  Object.keys(import.meta.glob("../../src/art/placeholders/sauces/*.svg")),
  ".svg",
);

const STEPS: Step[] = ["base", "protein", "veg"];
const SLOTS: Slot[] = ["base", "heat", "acid", "sweet", "aromatic"];
const DIETS: Diet[] = ["vegan", "vegetarian", "omni"];
const FORMS: Form[] = ["grain", "chunk", "slice", "shred", "round", "floret"];
const SECTIONS: GrocerySection[] = ["produce", "protein", "pantry"];
const FOOD_TYPES: FoodType[] = [
  "grain",
  "tuber",
  "noodle",
  "poultry",
  "red meat",
  "pork",
  "fish",
  "shellfish",
  "soy",
  "wheat gluten",
  "legume",
  "legume pod",
  "egg",
  "cheese",
  "vegetable",
  "root vegetable",
  "brassica",
  "leafy green",
  "allium",
  "fruit",
  "grain vegetable",
  "fermented vegetable",
  "fresh salsa",
];
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const allIds = [...INGREDIENTS.map((i) => i.id), ...SAUCE_COMPONENTS.map((c) => c.id)];

function isMacros(m: Macros): boolean {
  return (["kcal", "protein", "carbs", "fat", "fiber"] as const).every(
    (k) => Number.isFinite(m[k]) && m[k] >= 0,
  );
}

function slotCounts(sauce: Sauce): Record<Slot, number> {
  const counts: Record<Slot, number> = { base: 0, heat: 0, acid: 0, sweet: 0, aromatic: 0 };
  for (const id of sauce) {
    const c = componentById(id);
    if (c) counts[c.slot] += 1;
  }
  return counts;
}

function sauceProblems(sauce: Sauce): string[] {
  const problems: string[] = [];
  if (sauce.length > MAX_SAUCE_COMPONENTS) problems.push("too many components");
  if (new Set(sauce).size !== sauce.length) problems.push("duplicate component");
  for (const id of sauce) if (!componentById(id)) problems.push(`unknown component ${id}`);
  const counts = slotCounts(sauce);
  for (const slot of SLOTS) {
    const { min, max } = SLOT_LIMITS[slot];
    if (counts[slot] < min || counts[slot] > max) problems.push(`${slot} count ${counts[slot]}`);
  }
  return problems;
}

// The C3 selection rules restated from C1 constants; validateBowl (T07) does not exist yet.
function bowlProblems(bowl: Bowl): string[] {
  const problems: string[] = [];
  for (const step of STEPS) {
    const picks = bowl[step];
    const { min, max } = SELECTION[step];
    if (picks.length < min || picks.length > max) problems.push(`${step} count ${picks.length}`);
    if (new Set(picks.map((p) => p.id)).size !== picks.length) problems.push(`${step} duplicate`);
    for (const p of picks) {
      const item = ingredientById(p.id);
      if (!item || item.step !== step) problems.push(`${p.id} is not a ${step}`);
      if (!(p.portion in PORTION_MULT)) problems.push(`${p.id} portion ${p.portion}`);
    }
  }
  const { min, max } = SELECTION.sauce;
  if (bowl.sauces.length < min || bowl.sauces.length > max) problems.push("sauce count");
  for (const s of bowl.sauces) problems.push(...sauceProblems(s));
  return problems;
}

describe("C2 counts", () => {
  it("has 8 bases, 17 proteins and 14 veg", () => {
    const count = (step: Step) => INGREDIENTS.filter((i) => i.step === step).length;
    expect([count("base"), count("protein"), count("veg")]).toEqual([8, 17, 14]);
  });

  it("has 39 sauce components, 20 presets and 12 archetypes", () => {
    expect([SAUCE_COMPONENTS.length, PRESETS.length, ARCHETYPES.length]).toEqual([39, 20, 12]);
  });

  it("lists ingredients grouped by step in UI order: bases, proteins, veg", () => {
    const steps = INGREDIENTS.map((i) => i.step);
    expect(steps).toEqual([...steps].sort((a, b) => STEPS.indexOf(a) - STEPS.indexOf(b)));
  });
});

describe("C2 registry", () => {
  it("assigns contiguous codes from 0: ingredients 0 to 38, sauce components 39 to 77", () => {
    expect(REGISTRY.map((r) => r.code)).toEqual(REGISTRY.map((_, i) => i));
    expect(REGISTRY).toHaveLength(78);
    expect(REGISTRY.slice(0, 39).every((r) => r.kind === "ingredient")).toBe(true);
    expect(REGISTRY.slice(39).every((r) => r.kind === "sauce")).toBe(true);
  });

  it("keeps codes inside one byte", () => {
    expect(REGISTRY.every((r) => r.code >= 0 && r.code <= 255)).toBe(true);
  });

  it("matches registry.lock.json for every locked entry (append-only)", () => {
    expect(REGISTRY.length).toBeGreaterThanOrEqual(lock.length);
    expect(REGISTRY.slice(0, lock.length).map((r) => ({ ...r }))).toEqual(lock);
  });

  it("registers every catalog item exactly once with its own code and kind", () => {
    expect(REGISTRY.map((r) => r.id)).toEqual(allIds);
    for (const i of INGREDIENTS)
      expect(REGISTRY[i.code]).toEqual({ code: i.code, id: i.id, kind: "ingredient" });
    for (const c of SAUCE_COMPONENTS)
      expect(REGISTRY[c.code]).toEqual({ code: c.code, id: c.id, kind: "sauce" });
  });

  it("looks items up by id and by code", () => {
    for (const i of INGREDIENTS) {
      expect(ingredientById(i.id)).toBe(i);
      expect(itemByCode(i.code)).toBe(i);
    }
    for (const c of SAUCE_COMPONENTS) {
      expect(componentById(c.id)).toBe(c);
      expect(itemByCode(c.code)).toBe(c);
    }
    expect(ingredientById("s-mayo")).toBeUndefined();
    expect(componentById("rice-jasmine")).toBeUndefined();
    expect(itemByCode(78)).toBeUndefined();
    expect(itemByCode(-1)).toBeUndefined();
  });

  it("has no retired items at freeze", () => {
    expect([...INGREDIENTS, ...SAUCE_COMPONENTS].some((x) => x.retired)).toBe(false);
  });
});

describe("C2 ids", () => {
  it("are unique across ingredients and components and kebab-case", () => {
    expect(new Set(allIds).size).toBe(allIds.length);
    for (const id of allIds) expect(id).toMatch(KEBAB);
  });

  it("prefix every sauce component with s- and no ingredient", () => {
    expect(SAUCE_COMPONENTS.every((c) => c.id.startsWith("s-"))).toBe(true);
    expect(INGREDIENTS.some((i) => i.id.startsWith("s-"))).toBe(false);
  });

  it("match the art placeholder file names one to one", () => {
    expect(ingredientFiles).toHaveLength(39);
    expect(INGREDIENTS.map((i) => i.id).sort()).toEqual([...ingredientFiles].sort());
    expect(SAUCE_COMPONENTS.map((c) => c.id).sort()).toEqual([...sauceFiles].sort());
  });
});

describe("C2 ingredient tags", () => {
  it("carries every tag with a valid value", () => {
    for (const i of INGREDIENTS) {
      expect(i.name.trim(), i.id).not.toBe("");
      expect(STEPS, i.id).toContain(i.step);
      expect(DIETS, i.id).toContain(i.diet);
      expect(FOOD_TYPES, i.id).toContain(i.foodType);
      expect(FORMS, i.id).toContain(i.form);
      expect(SECTIONS, i.id).toContain(i.grocerySection);
      expect(i.prep.trim(), i.id).not.toBe("");
      expect(Array.isArray(i.allergens), i.id).toBe(true);
      for (const a of i.allergens) expect(ALLERGENS, i.id).toContain(a);
      expect(isMacros(i.per100g), i.id).toBe(true);
    }
  });

  it("gives a protein family to proteins and to nothing else", () => {
    for (const i of INGREDIENTS) {
      if (i.step === "protein") expect(PROTEIN_FAMILIES, i.id).toContain(i.family);
      else expect(i.family, i.id).toBeUndefined();
    }
  });

  it("covers all 7 protein families", () => {
    const families = new Set(INGREDIENTS.map((i) => i.family).filter(Boolean));
    expect([...families].sort()).toEqual([...PROTEIN_FAMILIES].sort());
  });

  it("lists allergens without duplicates, in ALLERGENS order", () => {
    for (const x of [...INGREDIENTS, ...SAUCE_COMPONENTS]) {
      const sorted = [...x.allergens].sort((a, b) => ALLERGENS.indexOf(a) - ALLERGENS.indexOf(b));
      expect(x.allergens, x.id).toEqual([...new Set(sorted)]);
    }
  });
});

describe("C2 sauce components", () => {
  it("carries every field with a valid value", () => {
    for (const c of SAUCE_COMPONENTS) {
      expect(c.name.trim(), c.id).not.toBe("");
      expect(SLOTS, c.id).toContain(c.slot);
      expect(DIETS, c.id).toContain(c.diet);
      expect(SECTIONS, c.id).toContain(c.grocerySection);
      expect(c.color, c.id).toMatch(/^#[0-9a-f]{6}$/);
      expect(c.colorWeight, c.id).toBeGreaterThan(0);
      expect(c.amount, c.id).toBeGreaterThan(0);
      expect(["tsp", "tbsp", "cup", "clove", "piece"], c.id).toContain(c.unit);
      expect(c.grams, c.id).toBeGreaterThan(0);
      for (const a of c.allergens) expect(ALLERGENS, c.id).toContain(a);
      expect(isMacros(c.macros), c.id).toBe(true);
    }
  });

  it("gives every base a style and no other slot one", () => {
    for (const c of SAUCE_COMPONENTS) {
      if (c.slot === "base") expect(["drizzle", "dollop"], c.id).toContain(c.style);
      else expect(c.style, c.id).toBeUndefined();
    }
  });

  it("splits 10 base, 7 heat, 5 acid, 5 sweet, 12 aromatic", () => {
    const n = (slot: Slot) => SAUCE_COMPONENTS.filter((c) => c.slot === slot).length;
    expect(SLOTS.map(n)).toEqual([10, 7, 5, 5, 12]);
  });
});

describe("C2 presets", () => {
  it("have unique kebab-case ids and names", () => {
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
    expect(new Set(PRESETS.map((p) => p.name)).size).toBe(PRESETS.length);
    for (const p of PRESETS) expect(p.id).toMatch(KEBAB);
  });

  it("reference existing components by full id and obey SLOT_LIMITS", () => {
    for (const p of PRESETS) {
      for (const id of p.components) expect(id, p.id).toMatch(/^s-/);
      expect(sauceProblems(p.components), p.id).toEqual([]);
    }
  });

  it("are distinct component sets", () => {
    const keys = PRESETS.map((p) => [...p.components].sort().join(","));
    expect(new Set(keys).size).toBe(PRESETS.length);
  });
});

describe("C2 archetypes", () => {
  it("have unique kebab-case slugs and names, and a blurb", () => {
    expect(new Set(ARCHETYPES.map((a) => a.slug)).size).toBe(ARCHETYPES.length);
    expect(new Set(ARCHETYPES.map((a) => a.name)).size).toBe(ARCHETYPES.length);
    for (const a of ARCHETYPES) {
      expect(a.slug).toMatch(KEBAB);
      expect(a.blurb.trim(), a.slug).not.toBe("");
    }
  });

  it("are valid bowls under the selection and slot rules, at Regular portions", () => {
    for (const a of ARCHETYPES) {
      expect(bowlProblems(a.bowl), a.slug).toEqual([]);
      for (const step of STEPS) {
        for (const p of a.bowl[step]) expect(p.portion, a.slug).toBe("regular");
      }
    }
  });

  it("use one preset as each sauce", () => {
    const presetKeys = new Set(PRESETS.map((p) => p.components.join(",")));
    for (const a of ARCHETYPES) {
      for (const s of a.bowl.sauces) expect(presetKeys.has(s.join(",")), a.slug).toBe(true);
    }
  });
});

describe("C2 macros and sources", () => {
  // Extra check from C2, catching typos: kcal within 15% of the Atwater sum. Fiber counts
  // 2 kcal/g, not 4, as in USDA's own factors; with 4C real data fails (corn is 16% off).
  // Very lean produce rounds to single-digit kcal, so the band never narrows below 5 kcal.
  it("keeps per-100 g kcal close to 4P + 4(C - fiber) + 2 fiber + 9F", () => {
    for (const i of INGREDIENTS) {
      const m = i.per100g;
      const atwater = 4 * m.protein + 4 * (m.carbs - m.fiber) + 2 * m.fiber + 9 * m.fat;
      expect(Math.abs(m.kcal - atwater), i.id).toBeLessThanOrEqual(Math.max(0.15 * m.kcal, 5));
    }
  });

  it("keeps fiber within carbs", () => {
    for (const x of [
      ...INGREDIENTS.map((i) => i.per100g),
      ...SAUCE_COMPONENTS.map((c) => c.macros),
    ]) {
      expect(x.fiber).toBeLessThanOrEqual(x.carbs);
    }
  });

  it("maps every ingredient and component id to a USDA FoodData Central id", () => {
    expect(Object.keys(SOURCES).sort()).toEqual([...allIds].sort());
    for (const id of allIds) {
      expect(Number.isInteger(SOURCES[id]), id).toBe(true);
      expect(SOURCES[id], id).toBeGreaterThan(0);
    }
  });

  it("marks only catalog ids as checked against FoodData Central, each once", () => {
    expect(new Set(CHECKED).size).toBe(CHECKED.length);
    for (const id of CHECKED) expect(allIds, id).toContain(id);
  });
});
