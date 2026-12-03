// Contract C4 safe-fake stub (docs/factory/contracts.md). Ownership passes to T14, which
// implements it and deletes __STUB__.
import type { Bowl, Macros } from "../contracts/domain.ts";

export const __STUB__ = true;

const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

// One bowl, unrounded: per100g x the pick's grams from pickGrams, plus each sauce scaled
// linearly so its components total 40 g.
export const bowlMacros: (bowl: Bowl) => Macros = () => ({ ...ZERO });

// Display rounding: kcal, protein, carbs and fat to integers, fiber to 1 decimal (0.5 rounds up).
export const roundMacros: (m: Macros) => Macros = () => ({ ...ZERO });
