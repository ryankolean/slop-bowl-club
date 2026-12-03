// Contract C4 safe-fake stub (docs/factory/contracts.md). Ownership passes to T16, which
// implements it and deletes __STUB__.
import type { Allergen, Bowl, Diet, ProteinFamily } from "../contracts/domain.ts";

export const __STUB__ = true;

// The least permissive part (highest DIET_RANK), sauce components included.
export const bowlDiet: (bowl: Bowl) => Diet = () => "omni";

// Union of every part's allergens, in ALLERGENS order, unique.
export const bowlAllergens: (bowl: Bowl) => Allergen[] = () => [];

// Bit i set for ALLERGENS[i].
export const allergenMask: (list: Allergen[]) => number = () => 0;

// The first protein's family.
export const bowlFamily: (bowl: Bowl) => ProteinFamily = () => "poultry";
