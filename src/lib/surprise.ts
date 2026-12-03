// Contract C4 safe-fake stub (docs/factory/contracts.md). Ownership passes to T16, which
// implements it and deletes __STUB__.
import type { Bowl, Filters } from "../contracts/domain.ts";

export const __STUB__ = true;

// Respects filters. With probability 0.5 (rand() < 0.5) a fitting archetype, otherwise (or when
// none fits) a random valid bowl from the filtered catalog.
export const surpriseBowl: (
  f: Filters,
  rand: () => number,
) => { bowl: Bowl; archetype: string | null } = () => ({
  bowl: { base: [], protein: [], veg: [], sauces: [] },
  archetype: null,
});
