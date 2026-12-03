// Contract C4 safe-fake stub (docs/factory/contracts.md). Ownership passes to T16, which
// implements it and deletes __STUB__.
import type { Bowl } from "../contracts/domain.ts";

export const __STUB__ = true;

// Deterministic from encode(bowl); word lists live in src/data/names.ts (owned by T16).
export const bowlName: (bowl: Bowl) => string = () => "Untitled slop";
