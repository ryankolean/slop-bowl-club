// Bowl reducer (C5). Pure and never throws: unknown ids, bad indexes and actions that do not apply
// return the same state object, so React skips the render. Over a limit returns a rejection with
// the bowl unchanged; cards are never disabled silently.
import { SELECTION, SERVINGS, SLOT_LIMITS } from "../contracts/constants.ts";
import type { Bowl, Pick, Slot, Step } from "../contracts/domain.ts";
import { PRESETS, componentById, ingredientById } from "../data/index.ts";
import { validateBowl, validateSauce } from "../lib/rules.ts";
import type { BowlAction, BowlState, Rejection } from "./types.ts";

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

// Every real change bumps seq, so a repeated rejection gets a new `at` and the UI replays it.
function next(s: BowlState, patch: Partial<BowlState>): BowlState {
  return { ...s, ...patch, seq: s.seq + 1 };
}

function reject(s: BowlState, target: Rejection["target"]): BowlState {
  return next(s, { rejection: { target, reason: "full", at: s.seq + 1 } });
}

// A successful bowl change: the last Undo lasts only until the next change (spec, Motion
// vocabulary), a changed bowl is no longer the saved one, and it counts as an edit.
function changeBowl(s: BowlState, bowl: Bowl, patch: Partial<BowlState> = {}): BowlState {
  return next(s, {
    bowl,
    rejection: null,
    undo: null,
    saved: false,
    edited: true,
    ...patch,
  });
}

// One level of undo: the stored state never carries its own undo, so entries cannot nest.
function undoEntry(s: BowlState, label: string): BowlState["undo"] {
  return { label, prev: { ...s, undo: null, rejection: null } };
}

function toggle(s: BowlState, step: Step, id: string): BowlState {
  const picks = s.bowl[step];
  const at = picks.findIndex((p) => p.id === id);
  if (at >= 0) {
    const name = ingredientById(id)?.name ?? "item";
    const bowl = { ...s.bowl, [step]: picks.filter((_, i) => i !== at) };
    return changeBowl(s, bowl, { undo: undoEntry(s, `Removed ${name}`) });
  }
  const item = ingredientById(id);
  if (item?.step !== step || item.retired) return s;
  if (picks.length >= SELECTION[step].max) return reject(s, { kind: "step", step });
  const pick: Pick = { id, portion: "regular" };
  return changeBowl(s, { ...s.bowl, [step]: [...picks, pick] });
}

function portion(s: BowlState, a: Extract<BowlAction, { type: "portion" }>): BowlState {
  const picks = s.bowl[a.step];
  const at = picks.findIndex((p) => p.id === a.id);
  if (at < 0 || picks[at]?.portion === a.portion) return s;
  const updated = picks.map((p, i) => (i === at ? { id: p.id, portion: a.portion } : p));
  return changeBowl(s, { ...s.bowl, [a.step]: updated });
}

function draftOpen(s: BowlState, index: number | null): BowlState {
  if (s.draft && s.draft.editing === index) return s;
  if (index === null) return next(s, { draft: { components: [], editing: null } });
  const sauce = s.bowl.sauces[index];
  if (!sauce) return s;
  return next(s, { draft: { components: [...sauce], editing: index } });
}

function draftToggle(s: BowlState, componentId: string): BowlState {
  const draft = s.draft;
  if (!draft) return s;
  if (draft.components.includes(componentId)) {
    const components = draft.components.filter((c) => c !== componentId);
    return next(s, { draft: { ...draft, components }, rejection: null });
  }
  const comp = componentById(componentId);
  if (!comp || comp.retired) return s;
  const slot: Slot = comp.slot;
  const inSlot = draft.components.filter((c) => componentById(c)?.slot === slot);
  const { max } = SLOT_LIMITS[slot];
  let components: string[];
  if (inSlot.length < max) components = [...draft.components, componentId];
  else if (max === 1) {
    components = [...draft.components.filter((c) => !inSlot.includes(c)), componentId];
  } else return reject(s, { kind: "slot", slot });
  return next(s, { draft: { ...draft, components }, rejection: null });
}

function draftPreset(s: BowlState, presetId: string): BowlState {
  const preset = PRESETS.find((p) => p.id === presetId);
  if (!s.draft || !preset) return s;
  return next(s, { draft: { ...s.draft, components: [...preset.components] }, rejection: null });
}

const SAUCE_FULL: Rejection["target"] = { kind: "step", step: "sauce" };

function draftCommit(s: BowlState): BowlState {
  const draft = s.draft;
  if (!draft || validateSauce(draft.components).length > 0) return s;
  const sauces = s.bowl.sauces;
  const sauce = [...draft.components];
  if (draft.editing !== null && draft.editing < sauces.length) {
    const replaced = sauces.map((x, i) => (i === draft.editing ? sauce : x));
    return changeBowl(s, { ...s.bowl, sauces: replaced }, { draft: null });
  }
  if (sauces.length >= SELECTION.sauce.max) return reject(s, SAUCE_FULL);
  return changeBowl(s, { ...s.bowl, sauces: [...sauces, sauce] }, { draft: null });
}

function sauceAdd(s: BowlState, presetId: string): BowlState {
  const preset = PRESETS.find((p) => p.id === presetId);
  if (!preset) return s;
  if (s.bowl.sauces.length >= SELECTION.sauce.max) return reject(s, SAUCE_FULL);
  return changeBowl(s, { ...s.bowl, sauces: [...s.bowl.sauces, [...preset.components]] });
}

function sauceRemove(s: BowlState, index: number): BowlState {
  if (!s.bowl.sauces[index]) return s;
  const sauces = s.bowl.sauces.filter((_, i) => i !== index);
  // A draft editing a later sauce follows it down one place; one editing this sauce becomes new.
  let draft = s.draft;
  if (draft?.editing != null && draft.editing >= index) {
    draft = { ...draft, editing: draft.editing === index ? null : draft.editing - 1 };
  }
  return changeBowl(s, { ...s.bowl, sauces }, { draft, undo: undoEntry(s, "Removed sauce") });
}

function load(s: BowlState, a: Extract<BowlAction, { type: "load" }>): BowlState {
  const undoable = a.source === "surprise" && s.revealed;
  return next(s, {
    bowl: a.bowl,
    source: a.source,
    step: "base",
    draft: null,
    revealed: a.reveal === true,
    edited: false,
    saved: a.source === "saved",
    rejection: null,
    undo: undoable ? undoEntry(s, "New surprise bowl") : null,
  });
}

function isEmpty(b: Bowl): boolean {
  return !b.base.length && !b.protein.length && !b.veg.length && !b.sauces.length;
}

export function reducer(s: BowlState, a: BowlAction): BowlState {
  switch (a.type) {
    case "toggle":
      return toggle(s, a.step, a.id);
    case "portion":
      return portion(s, a);
    case "step":
      return s.step === a.step ? s : next(s, { step: a.step });
    case "draftOpen":
      return draftOpen(s, a.index);
    case "draftToggle":
      return draftToggle(s, a.componentId);
    case "draftPreset":
      return draftPreset(s, a.presetId);
    case "draftCommit":
      return draftCommit(s);
    case "sauceAdd":
      return sauceAdd(s, a.presetId);
    case "sauceRemove":
      return sauceRemove(s, a.index);
    case "load":
      return load(s, a);
    case "reveal":
      return s.revealed || validateBowl(s.bowl).length > 0 ? s : next(s, { revealed: true });
    case "edit":
      return s.revealed ? next(s, { revealed: false }) : s;
    case "startOver":
      if (isEmpty(s.bowl) && !s.draft && !s.revealed) return s;
      return next(s, {
        ...initialState,
        servings: s.servings,
        undo: undoEntry(s, "Started over"),
      });
    case "undo":
      return s.undo ? next(s, { ...s.undo.prev, undo: null, rejection: null }) : s;
    case "servings": {
      if (!Number.isFinite(a.n)) return s;
      const n = Math.min(SERVINGS.max, Math.max(SERVINGS.min, Math.round(a.n)));
      return n === s.servings ? s : next(s, { servings: n });
    }
    case "saved":
      return s.saved ? s : next(s, { saved: true });
    default:
      return s;
  }
}
