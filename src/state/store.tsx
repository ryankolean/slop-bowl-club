// Contract C5 safe-fake stub. Ownership passes to T17, which adds derivation, the storage wrapper
// and the sbc:v1:draft session mirror, then deletes __STUB__.
import { createContext, use, useReducer, type ReactNode } from "react";
import type { DerivedBowl } from "../contracts/domain.ts";
import { initialState, reducer } from "./reducer.ts";
import type { BowlAction, BowlState, LiveBowl } from "./types.ts";

export const __STUB__ = true;

type BowlContextValue = {
  state: BowlState;
  dispatch: (a: BowlAction) => void;
  derived: DerivedBowl | null;
  live: LiveBowl;
};

const EMPTY_LIVE: LiveBowl = {
  macros: { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  grams: { base: [], protein: [], veg: [] },
  sauces: [],
};

const BowlContext = createContext<BowlContextValue | null>(null);

export function BowlProvider(p: { initial?: BowlState; children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, p.initial ?? initialState);
  return (
    <BowlContext value={{ state, dispatch, derived: null, live: EMPTY_LIVE }}>
      {p.children}
    </BowlContext>
  );
}

// Outside a provider the stub falls back to the initial state, so stray consumers do not crash.
export function useBowl(): BowlContextValue {
  return (
    use(BowlContext) ?? {
      state: initialState,
      dispatch: () => undefined,
      derived: null,
      live: EMPTY_LIVE,
    }
  );
}
