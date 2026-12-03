// Contract C4 (docs/factory/contracts.md), spec: Portions and grams.
import { CATEGORY_GRAMS, PORTION_MULT } from "../contracts/constants.ts";
import type { Bowl, Pick, Step } from "../contracts/domain.ts";

const stepGrams = (picks: Pick[], total: number): number[] =>
  picks.map((p) => Math.round((total / picks.length) * PORTION_MULT[p.portion]));

// Category total split equally across the step's picks, then x PORTION_MULT, then Math.round
// (0.5 rounds up). Per pick, in pick order. Spec example: 2 bases, one Extra -> [113, 75].
export function pickGrams(bowl: Bowl): Record<Step, number[]> {
  return {
    base: stepGrams(bowl.base, CATEGORY_GRAMS.base),
    protein: stepGrams(bowl.protein, CATEGORY_GRAMS.protein),
    veg: stepGrams(bowl.veg, CATEGORY_GRAMS.veg),
  };
}
