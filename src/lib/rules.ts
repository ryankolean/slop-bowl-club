// Contract C3 (docs/factory/contracts.md): the spec's Steps and selection rules and Sauce station
// tables, with limits from SELECTION and SLOT_LIMITS (C1). Runs in the Worker on every share
// request, so it loops over the short arrays instead of building sets.
import type { Bowl, BuilderStep, Sauce, Slot, Step } from "../contracts/domain.ts";
import { SELECTION, SLOT_LIMITS } from "../contracts/constants.ts";
import { componentById, ingredientById } from "../data/index.ts";

// Implemented: see the note on __STUB__ in codec.ts.
export const __STUB__ = false;

export type RuleViolation =
  | { kind: "count"; step: BuilderStep; min: number; max: number; actual: number }
  | { kind: "slot"; sauce: number; slot: Slot; min: number; max: number; actual: number }
  | { kind: "duplicate"; step: BuilderStep | "component"; id: string }
  | { kind: "unknown"; id: string };

const STEPS: readonly Step[] = ["base", "protein", "veg"];
const SLOTS = Object.keys(SLOT_LIMITS) as Slot[];

function checkCount(step: BuilderStep, actual: number, out: RuleViolation[]): void {
  const { min, max } = SELECTION[step];
  if (actual < min || actual > max) out.push({ kind: "count", step, min, max, actual });
}

function seenBefore(ids: readonly string[], i: number): boolean {
  for (let j = 0; j < i; j++) if (ids[j] === ids[i]) return true;
  return false;
}

function checkSauce(sauce: Sauce, index: number, out: RuleViolation[]): void {
  const counts: Record<Slot, number> = { base: 0, heat: 0, acid: 0, sweet: 0, aromatic: 0 };
  for (let i = 0; i < sauce.length; i++) {
    const id = sauce[i] ?? "";
    const component = componentById(id);
    if (!component) out.push({ kind: "unknown", id });
    else if (seenBefore(sauce, i)) out.push({ kind: "duplicate", step: "component", id });
    else counts[component.slot]++;
  }
  for (const slot of SLOTS) {
    const { min, max } = SLOT_LIMITS[slot];
    const actual = counts[slot];
    if (actual < min || actual > max) {
      out.push({ kind: "slot", sauce: index, slot, min, max, actual });
    }
  }
}

// [] means valid. A slot violation's `sauce` is the 0-based index into bowl.sauces.
export function validateBowl(bowl: Bowl): RuleViolation[] {
  const out: RuleViolation[] = [];
  for (const step of STEPS) {
    const picks = bowl[step];
    checkCount(step, picks.length, out);
    for (let i = 0; i < picks.length; i++) {
      const id = picks[i]?.id ?? "";
      if (ingredientById(id)?.step !== step) out.push({ kind: "unknown", id });
      else if (picks.findIndex((p) => p.id === id) < i) {
        out.push({ kind: "duplicate", step, id });
      }
    }
  }
  checkCount("sauce", bowl.sauces.length, out);
  for (let i = 0; i < bowl.sauces.length; i++) checkSauce(bowl.sauces[i] ?? [], i, out);
  return out;
}

// A lone sauce has no position in a bowl, so its slot violations report `sauce: 0`.
export function validateSauce(sauce: Sauce): RuleViolation[] {
  const out: RuleViolation[] = [];
  checkSauce(sauce, 0, out);
  return out;
}
