// The bowl store (C5): one useReducer. It restores the in-progress bowl from sbc:v1:draft in
// sessionStorage and mirrors every change back, so a reload mid-build keeps the bowl and a new tab
// starts fresh (spec, Goals 9a).
import { createContext, use, useEffect, useMemo, useReducer, type ReactNode } from "react";
import { PORTION_MULT, STORAGE_KEYS } from "../contracts/constants.ts";
import type { Bowl, DerivedBowl, Pick, Portion, Sauce, Step } from "../contracts/domain.ts";
import { componentById, ingredientById } from "../data/index.ts";
import { deriveBowl } from "../lib/derive.ts";
import { liveBowl } from "../lib/live.ts";
import { validateBowl } from "../lib/rules.ts";
import { getPlatform } from "../platform/index.ts";
import { initialState, reducer } from "./reducer.ts";
import type { BowlAction, BowlState, LiveBowl } from "./types.ts";

const DRAFT = STORAGE_KEYS.session.draft;

type BowlContextValue = {
  state: BowlState;
  dispatch: (a: BowlAction) => void;
  derived: DerivedBowl | null;
  live: LiveBowl;
};

function isPortion(x: unknown): x is Portion {
  return typeof x === "string" && Object.hasOwn(PORTION_MULT, x);
}

function picksFor(step: Step, x: unknown): Pick[] {
  if (!Array.isArray(x)) return [];
  const out: Pick[] = [];
  for (const p of x as unknown[]) {
    if (typeof p !== "object" || p === null) continue;
    const { id, portion } = p as Record<string, unknown>;
    if (typeof id !== "string" || !isPortion(portion)) continue;
    if (ingredientById(id)?.step !== step || out.some((q) => q.id === id)) continue;
    out.push({ id, portion });
  }
  return out;
}

function saucesFrom(x: unknown): Sauce[] {
  if (!Array.isArray(x)) return [];
  return (x as unknown[])
    .filter((s): s is unknown[] => Array.isArray(s))
    .map((s) => s.filter((c): c is string => typeof c === "string" && !!componentById(c)))
    .filter((s) => s.length > 0);
}

// The stored draft is whatever an earlier build of the app wrote, so rebuild it from known ids
// only. Not a bowl at all means a fresh start.
function restoreBowl(raw: unknown): Bowl | null {
  if (typeof raw !== "object" || raw === null) return null;
  const o = raw as Record<string, unknown>;
  const parts = [o["base"], o["protein"], o["veg"], o["sauces"]];
  if (!parts.every(Array.isArray)) return null;
  return {
    base: picksFor("base", o["base"]),
    protein: picksFor("protein", o["protein"]),
    veg: picksFor("veg", o["veg"]),
    sauces: saucesFrom(o["sauces"]),
  };
}

function init(initial: BowlState | undefined): BowlState {
  if (initial) return initial;
  const bowl = restoreBowl(getPlatform().storage.get<unknown>("session", DRAFT));
  return bowl ? { ...initialState, bowl } : initialState;
}

function isEmpty(b: Bowl): boolean {
  return !b.base.length && !b.protein.length && !b.veg.length && !b.sauces.length;
}

const BowlContext = createContext<BowlContextValue | null>(null);

export function BowlProvider(p: { initial?: BowlState; children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, p.initial, init);
  const { bowl } = state;

  useEffect(() => {
    const { storage } = getPlatform();
    if (isEmpty(bowl)) storage.remove("session", DRAFT);
    else storage.set("session", DRAFT, bowl);
  }, [bowl]);

  const derived = useMemo(
    () => (validateBowl(bowl).length === 0 ? deriveBowl(bowl) : null),
    [bowl],
  );
  const live = useMemo(() => liveBowl(bowl), [bowl]);
  const value = useMemo(() => ({ state, dispatch, derived, live }), [state, derived, live]);

  return <BowlContext value={value}>{p.children}</BowlContext>;
}

const OUTSIDE: BowlContextValue = {
  state: initialState,
  dispatch: () => undefined,
  derived: null,
  live: liveBowl(initialState.bowl),
};

// Outside a provider it answers the empty bowl, so a stray consumer (a fixture, a test) never crashes.
export function useBowl(): BowlContextValue {
  return use(BowlContext) ?? OUTSIDE;
}
