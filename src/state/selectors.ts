// Bowl selectors (C5). Pure functions of BowlState.
import { CATEGORY_GRAMS, PORTION_MULT, SELECTION } from "../contracts/constants.ts";
import type { Bowl, BuilderStep, Pick, Step } from "../contracts/domain.ts";
import { ingredientById } from "../data/index.ts";
import { validateBowl, validateSauce } from "../lib/rules.ts";
import type { BowlState, Rejection } from "./types.ts";

const STEPS: readonly Step[] = ["base", "protein", "veg"];

export function canNext(s: BowlState): boolean {
  const count = s.step === "sauce" ? s.bowl.sauces.length : s.bowl[s.step].length;
  return count >= SELECTION[s.step].min;
}

// Every minimum met and nothing out of the rules, the same test `derived` uses.
export function canReveal(s: BowlState): boolean {
  return validateBowl(s.bowl).length === 0;
}

export function canCommitDraft(s: BowlState): boolean {
  return s.draft !== null && validateSauce(s.draft.components).length === 0;
}

// The C4 grams rule (category total split across the step's picks, times the portion, rounded).
// Inline because pickGrams (src/lib/grams.ts) is a T14 stub when this lands; swap to it after.
function grams(bowl: Bowl, step: Step, pick: Pick): number {
  const n = bowl[step].length;
  return n ? Math.round((CATEGORY_GRAMS[step] / n) * PORTION_MULT[pick.portion]) : 0;
}

function nameOf(id: string): string {
  return ingredientById(id)?.name ?? id;
}

const STEP_LABEL: Record<BuilderStep, string> = {
  base: "Bases",
  protein: "Proteins",
  veg: "Veggies",
  sauce: "Sauces",
};

function rejectionText(r: Rejection): string {
  if (r.target.kind === "slot") return `The ${r.target.slot} slot is full`;
  return `${STEP_LABEL[r.target.step]} are full`;
}

function isEmpty(b: Bowl): boolean {
  return !b.base.length && !b.protein.length && !b.veg.length && !b.sauces.length;
}

// Text for the polite live region (spec, Screen readers), or null when nothing worth announcing
// changed. The page debounces it, so rapid taps collapse into the last summary.
export function liveSummary(prev: BowlState, next: BowlState): string | null {
  if (next.rejection && next.rejection.at !== prev.rejection?.at) {
    return rejectionText(next.rejection);
  }
  if (prev.bowl === next.bowl) return null;
  const said: string[] = [];
  for (const step of STEPS) {
    const before = prev.bowl[step];
    const after = next.bowl[step];
    for (const p of after) {
      const old = before.find((b) => b.id === p.id);
      if (!old) said.push(`${nameOf(p.id)} added, ${String(grams(next.bowl, step, p))} g`);
      else if (old.portion !== p.portion) {
        said.push(`${nameOf(p.id)}, ${p.portion}, ${String(grams(next.bowl, step, p))} g`);
      }
    }
    for (const b of before) {
      if (!after.some((p) => p.id === b.id)) said.push(`${nameOf(b.id)} removed`);
    }
  }
  const a = prev.bowl.sauces.length;
  const b = next.bowl.sauces.length;
  if (b > a) said.push("Sauce added");
  else if (b < a) said.push("Sauce removed");
  else if (JSON.stringify(prev.bowl.sauces) !== JSON.stringify(next.bowl.sauces)) {
    said.push("Sauce updated");
  }
  // A load, Start over or Undo changes many things at once: one short line, not a list.
  if (said.length > 1) return isEmpty(next.bowl) ? "Bowl cleared" : "Bowl updated";
  return said[0] ?? null;
}
