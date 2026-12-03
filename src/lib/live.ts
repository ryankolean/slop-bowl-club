// Contract C4 safe-fake stub (docs/factory/contracts.md). Ownership passes to T14, which
// implements it and deletes __STUB__.
import type { Bowl, DerivedBowl, Macros, Step } from "../contracts/domain.ts";

export const __STUB__ = true;

// Like deriveBowl but for a partial bowl mid-build (no encode, so no name).
export const liveBowl: (bowl: Bowl) => {
  macros: Macros;
  grams: Record<Step, number[]>;
  sauces: DerivedBowl["sauces"];
} = () => ({
  macros: { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  grams: { base: [], protein: [], veg: [] },
  sauces: [],
});
