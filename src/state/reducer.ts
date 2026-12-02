// Contract C5 safe-fake stub. Ownership passes to T17, which implements it and deletes __STUB__.
import type { BowlAction, BowlState } from "./types.ts";

export const __STUB__ = true;

export const initialState: BowlState = {
  bowl: { base: [], protein: [], veg: [], sauces: [] },
  step: "base",
  servings: 1,
  draft: null,
  source: "new",
  edited: false,
  saved: false,
  revealed: false,
  rejection: null,
  undo: null,
  seq: 0,
};

// Pure and never throws. The stub ignores every action so consumers can mount before T17 lands.
export const reducer: (s: BowlState, a: BowlAction) => BowlState = (s) => s;
