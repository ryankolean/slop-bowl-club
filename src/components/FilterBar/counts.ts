// What the filters leave on each builder step: the live "Show n" count in the filters sheet and the
// empty-step check (spec, Diet and allergens: "If filters leave a step with no options").
import type { BuilderStep, Filters, Ingredient, SauceComponent } from "../../contracts/domain.ts";
import { INGREDIENTS, SAUCE_COMPONENTS } from "../../data/index.ts";
import { itemAllowed } from "../../lib/filters.ts";

export type Catalog = {
  ingredients: readonly Ingredient[];
  components: readonly SauceComponent[];
};

const CATALOG: Catalog = { ingredients: INGREDIENTS, components: SAUCE_COMPONENTS };

/** Nothing filtered: what "Clear filters" and "Clear all" set. */
export const NO_FILTERS: Filters = { diet: "all", freeOf: [] };

// A sauce needs exactly one base, so the sauce step is only as open as its allowed bases.
export function stepOptionCount(step: BuilderStep, f: Filters, catalog: Catalog = CATALOG): number {
  const items: readonly (Ingredient | SauceComponent)[] =
    step === "sauce"
      ? catalog.components.filter((c) => c.slot === "base")
      : catalog.ingredients.filter((i) => i.step === step && i.retired !== true);
  return items.filter((x) => itemAllowed(x, f)).length;
}

/** The count badge: one for a diet other than All, plus one per "Free of" allergen. */
export function activeFilterCount(f: Filters): number {
  return (f.diet === "all" ? 0 : 1) + f.freeOf.length;
}

const NOUN: Record<BuilderStep, readonly [string, string]> = {
  base: ["base", "bases"],
  protein: ["protein", "proteins"],
  veg: ["veggie", "veggies"],
  sauce: ["sauce base", "sauce bases"],
};

/** "Show 8 proteins" (W04). */
export function showLabel(step: BuilderStep, n: number): string {
  return `Show ${String(n)} ${NOUN[step][n === 1 ? 0 : 1]}`;
}
