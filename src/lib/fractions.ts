// Contract C4 safe-fake stub (docs/factory/contracts.md). Ownership passes to T14, which
// implements it and deletes __STUB__.
import type { Sauce, Unit } from "../contracts/domain.ts";

export const __STUB__ = true;

export type RecipeLine = {
  id: string;
  name: string;
  amount: number;
  unit: Unit;
  display: string;
  grams: number;
};

// Kitchen steps: tsp 1/4, tbsp 1/2, cup 1/4, clove 1/2, piece 1/2; never below one step.
export const roundAmount: (amount: number, unit: Unit) => number = () => 0;

// 1.5, "tbsp" -> "1 1/2 tbsp".
export const formatAmount: (amount: number, unit: Unit) => string = () => "";

// Components scaled together so their grams total 40 per serving, then x servings (default 1).
export const sauceRecipe: (sauce: Sauce, servings?: number) => RecipeLine[] = () => [];
