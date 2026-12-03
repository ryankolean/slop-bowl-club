// Contract C4 safe-fake stub (docs/factory/contracts.md). Ownership passes to T16, which
// implements it and deletes __STUB__.
import type {
  Allergen,
  Bowl,
  Filters,
  Ingredient,
  SauceComponent,
  SaucePreset,
} from "../contracts/domain.ts";

export const __STUB__ = true;

// vegan: vegan items only; vegetarian: vegan and vegetarian; all: everything. freeOf excludes
// any item carrying a listed allergen.
export const itemAllowed: (item: Ingredient | SauceComponent, f: Filters) => boolean = () => true;

// Allowed only if every component is.
export const presetAllowed: (p: SaucePreset, f: Filters) => boolean = () => true;

// Bowl items the filters exclude, with the filtered allergens they carry or ["diet"].
export const filterConflicts: (
  bowl: Bowl,
  f: Filters,
) => { id: string; reasons: Allergen[] | ["diet"] }[] = () => [];
