// Contract C4 safe-fake stub (docs/factory/contracts.md). Ownership passes to T14, which
// implements it and deletes __STUB__.
import type { Bowl, Step } from "../contracts/domain.ts";

export const __STUB__ = true;

// Category total split equally across the step's picks, then x PORTION_MULT, then Math.round
// (0.5 rounds up). Per pick, in pick order. Spec example: 2 bases, one Extra -> [113, 75].
export const pickGrams: (bowl: Bowl) => Record<Step, number[]> = () => ({
  base: [],
  protein: [],
  veg: [],
});
