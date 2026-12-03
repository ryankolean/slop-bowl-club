// Contract C4 safe-fake stub (docs/factory/contracts.md). Ownership passes to T14, which
// implements it and deletes __STUB__.
import type { Bowl, GrocerySection } from "../contracts/domain.ts";

export const __STUB__ = true;

export type GroceryLine = { section: GrocerySection; id: string; name: string; qty: string };

// One line per item, grouped Produce, Protein, Pantry; quantities x servings.
export const groceryList: (bowl: Bowl, servings: number) => GroceryLine[] = () => [];
