// Contract C4 safe-fake stub (docs/factory/contracts.md). Ownership passes to T16, which
// implements it and deletes __STUB__.
import type { Bowl, DerivedBowl } from "../contracts/domain.ts";

export const __STUB__ = true;

// The one call the Reveal, the Worker and the scripts use.
export const deriveBowl: (bowl: Bowl) => DerivedBowl = () => ({
  name: "Untitled slop",
  diet: "omni",
  allergens: [],
  allergenMask: 0,
  family: "poultry",
  macros: { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  grams: { base: [], protein: [], veg: [] },
  sauces: [],
});
