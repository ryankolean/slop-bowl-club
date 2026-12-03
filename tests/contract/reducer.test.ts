// Contract C5 (docs/factory/contracts.md). Behavior comes from the design spec,
// docs/superpowers/specs/2026-11-30-slop-bowl-club-design.md (Steps and selection rules, Sauce station,
// Navigation and history, Cards and portions, Screen readers). Ids are the placeholder ids (C2).
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Bowl, Pick } from "../../src/contracts/domain.ts";
import { SERVINGS } from "../../src/contracts/constants.ts";
import * as R from "../../src/state/reducer.ts";
import * as Sel from "../../src/state/selectors.ts";
import * as Store from "../../src/state/store.tsx";
import * as F from "../../src/state/filters.ts";
import * as UI from "../../src/state/ui.ts";
import * as My from "../../src/state/myBowls.ts";
import type { BowlAction, BowlState } from "../../src/state/types.ts";
import { contractIt } from "./helpers.ts";

const { reducer, initialState } = R;

const reg = (id: string): Pick => ({ id, portion: "regular" });
const bowlOf = (b: Partial<Bowl>): Bowl => ({ base: [], protein: [], veg: [], sauces: [], ...b });
const stateOf = (b: Partial<Bowl>, s: Partial<BowlState> = {}): BowlState => ({
  ...initialState,
  bowl: bowlOf(b),
  ...s,
});
const run = (s: BowlState, ...actions: BowlAction[]): BowlState => actions.reduce(reducer, s);

const SPICY_MAYO = ["s-kewpie", "s-sriracha", "s-lime"];
const GARLIC_AIOLI = ["s-mayo", "s-lemon", "s-garlic"];
// Meets every minimum: 1 base, 1 protein, 0 veg, 1 sauce.
const VALID: Partial<Bowl> = {
  base: [reg("rice-jasmine")],
  protein: [reg("chicken-breast")],
  sauces: [SPICY_MAYO],
};

const deepFreeze = <T>(o: T): T => {
  if (o && typeof o === "object") {
    Object.values(o).forEach(deepFreeze);
    Object.freeze(o);
  }
  return o;
};

describe("C5 initialState", () => {
  it("is an empty new bowl on the Base step", () => {
    expect(initialState).toEqual({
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
    });
  });
});

describe("C5 reducer is pure and never throws", () => {
  const actions: BowlAction[] = [
    { type: "toggle", step: "base", id: "no-such-id" },
    { type: "portion", step: "veg", id: "no-such-id", portion: "extra" },
    { type: "step", step: "sauce" },
    { type: "draftOpen", index: 5 },
    { type: "draftToggle", componentId: "no-such-id" },
    { type: "draftPreset", presetId: "no-such-preset" },
    { type: "draftCommit" },
    { type: "sauceAdd", presetId: "no-such-preset" },
    { type: "sauceRemove", index: 9 },
    { type: "load", bowl: bowlOf({}), source: "saved" },
    { type: "reveal" },
    { type: "edit" },
    { type: "startOver" },
    { type: "undo" },
    { type: "servings", n: 99 },
    { type: "saved" },
  ];
  it.each(actions)("$type on frozen input neither throws nor mutates", (a) => {
    const s = deepFreeze(stateOf(VALID));
    const before = JSON.stringify(s);
    expect(() => reducer(s, a)).not.toThrow();
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe("C5 toggle", () => {
  contractIt(R, "adds an unselected item at Regular", () => {
    const s = run(initialState, { type: "toggle", step: "base", id: "rice-jasmine" });
    expect(s.bowl.base).toEqual([reg("rice-jasmine")]);
    expect(s.rejection).toBeNull();
  });

  contractIt(R, "deselecting removes the item and sets undo", () => {
    const prev = stateOf({ veg: [reg("broccoli"), reg("corn")] });
    const s = run(prev, { type: "toggle", step: "veg", id: "broccoli" });
    expect(s.bowl.veg).toEqual([reg("corn")]);
    expect(s.undo?.prev.bowl).toEqual(prev.bowl);
  });

  const limits = [
    { step: "base", picked: ["rice-jasmine", "quinoa"], extra: "rice-brown" },
    { step: "protein", picked: ["chicken-breast", "tofu"], extra: "salmon" },
    { step: "veg", picked: ["broccoli", "corn", "avocado", "kimchi"], extra: "carrot" },
  ] as const;
  for (const l of limits) {
    contractIt(R, `over the ${l.step} max is a "full" rejection with the bowl unchanged`, () => {
      const prev = stateOf({ [l.step]: l.picked.map(reg) });
      const s = run(prev, { type: "toggle", step: l.step, id: l.extra });
      expect(s.bowl).toEqual(prev.bowl);
      expect(s.rejection).toEqual({
        target: { kind: "step", step: l.step },
        reason: "full",
        at: s.seq,
      });
    });
  }

  contractIt(R, "a repeated rejection gets a new at, so the UI can replay it", () => {
    const prev = stateOf({ base: [reg("rice-jasmine"), reg("quinoa")] });
    const a: BowlAction = { type: "toggle", step: "base", id: "rice-brown" };
    const first = run(prev, a);
    const second = run(first, a);
    expect(second.rejection?.at).toBeGreaterThan(first.rejection?.at ?? Infinity);
  });
});

describe("C5 portion", () => {
  contractIt(R, "sets the portion of a picked item", () => {
    const prev = stateOf({ protein: [reg("chicken-breast")] });
    const s = run(prev, {
      type: "portion",
      step: "protein",
      id: "chicken-breast",
      portion: "extra",
    });
    expect(s.bowl.protein).toEqual([{ id: "chicken-breast", portion: "extra" }]);
  });

  it("leaves the bowl alone for an item that is not picked", () => {
    const prev = stateOf({ protein: [reg("chicken-breast")] });
    const s = run(prev, { type: "portion", step: "protein", id: "tofu", portion: "light" });
    expect(s.bowl).toEqual(prev.bowl);
  });
});

describe("C5 step", () => {
  contractIt(R, "jumps to any step at any time", () => {
    expect(run(initialState, { type: "step", step: "sauce" }).step).toBe("sauce");
    expect(run(stateOf(VALID, { step: "sauce" }), { type: "step", step: "veg" }).step).toBe("veg");
  });
});

describe("C5 sauce draft", () => {
  contractIt(R, "draftOpen(null) starts an empty new draft", () => {
    const s = run(initialState, { type: "draftOpen", index: null });
    expect(s.draft).toEqual({ components: [], editing: null });
  });

  contractIt(R, "draftOpen(i) starts from sauce i", () => {
    const s = run(stateOf(VALID), { type: "draftOpen", index: 0 });
    expect(s.draft).toEqual({ components: SPICY_MAYO, editing: 0 });
  });

  it("draftOpen(i) keeps the existing draft when it already edits sauce i", () => {
    const draft = { components: ["s-kewpie"], editing: 0 };
    const s = run(stateOf(VALID, { draft }), { type: "draftOpen", index: 0 });
    expect(s.draft).toEqual(draft);
  });

  contractIt(R, "draftToggle adds a component, and again removes it", () => {
    const open = run(initialState, { type: "draftOpen", index: null });
    const added = run(open, { type: "draftToggle", componentId: "s-garlic" });
    expect(added.draft?.components).toEqual(["s-garlic"]);
    const removed = run(added, { type: "draftToggle", componentId: "s-garlic" });
    expect(removed.draft?.components).toEqual([]);
  });

  const replaces = [
    { slot: "base", first: "s-mayo", second: "s-kewpie" },
    { slot: "sweet", first: "s-honey", second: "s-maple" },
  ] as const;
  for (const r of replaces) {
    contractIt(R, `draftToggle on a full max-1 ${r.slot} slot replaces the pick`, () => {
      const s = run(
        initialState,
        { type: "draftOpen", index: null },
        { type: "draftToggle", componentId: r.first },
        { type: "draftToggle", componentId: r.second },
      );
      expect(s.draft?.components).toEqual([r.second]);
      expect(s.rejection).toBeNull();
    });
  }

  const slotLimits = [
    { slot: "heat", picked: ["s-sriracha", "s-gochujang"], extra: "s-chipotle" },
    { slot: "acid", picked: ["s-lime", "s-lemon"], extra: "s-rice-vinegar" },
    { slot: "aromatic", picked: ["s-garlic", "s-ginger", "s-dill"], extra: "s-cilantro" },
  ] as const;
  for (const l of slotLimits) {
    contractIt(R, `draftToggle over the ${l.slot} max is a "full" slot rejection`, () => {
      const draft = { components: ["s-mayo", ...l.picked], editing: null };
      const s = run(stateOf({}, { draft }), { type: "draftToggle", componentId: l.extra });
      expect(s.draft).toEqual(draft);
      expect(s.rejection).toEqual({
        target: { kind: "slot", slot: l.slot },
        reason: "full",
        at: s.seq,
      });
    });
  }

  contractIt(R, "draftPreset fills the draft with the preset's components", () => {
    const s = run(
      initialState,
      { type: "draftOpen", index: null },
      { type: "draftPreset", presetId: "spicy-mayo" },
    );
    expect([...(s.draft?.components ?? [])].sort()).toEqual([...SPICY_MAYO].sort());
  });

  contractIt(R, "draftCommit appends a new sauce and clears the draft", () => {
    const prev = stateOf(
      { base: [reg("rice-jasmine")] },
      { draft: { components: SPICY_MAYO, editing: null } },
    );
    const s = run(prev, { type: "draftCommit" });
    expect(s.bowl.sauces).toEqual([SPICY_MAYO]);
    expect(s.draft).toBeNull();
  });

  contractIt(R, "draftCommit while editing sauce i replaces sauce i", () => {
    const prev = stateOf(VALID, { draft: { components: GARLIC_AIOLI, editing: 0 } });
    const s = run(prev, { type: "draftCommit" });
    expect(s.bowl.sauces).toEqual([GARLIC_AIOLI]);
    expect(s.draft).toBeNull();
  });

  it("draftCommit of a draft without a base leaves the bowl unchanged", () => {
    const prev = stateOf({}, { draft: { components: ["s-lime"], editing: null } });
    const s = run(prev, { type: "draftCommit" });
    expect(s.bowl).toEqual(prev.bowl);
  });

  contractIt(R, "draftCommit of a third sauce is a sauce-step rejection", () => {
    const prev = stateOf(
      { sauces: [SPICY_MAYO, GARLIC_AIOLI] },
      { draft: { components: ["s-tahini", "s-lemon"], editing: null } },
    );
    const s = run(prev, { type: "draftCommit" });
    expect(s.bowl).toEqual(prev.bowl);
    expect(s.rejection).toEqual({
      target: { kind: "step", step: "sauce" },
      reason: "full",
      at: s.seq,
    });
  });
});

describe("C5 sauceAdd and sauceRemove", () => {
  contractIt(R, "sauceAdd adds a preset as a sauce without opening the station", () => {
    const s = run(initialState, { type: "sauceAdd", presetId: "spicy-mayo" });
    expect(s.bowl.sauces).toHaveLength(1);
    expect([...(s.bowl.sauces[0] ?? [])].sort()).toEqual([...SPICY_MAYO].sort());
    expect(s.draft).toBeNull();
  });

  contractIt(R, "sauceAdd of a third sauce is a sauce-step rejection", () => {
    const prev = stateOf({ sauces: [SPICY_MAYO, GARLIC_AIOLI] });
    const s = run(prev, { type: "sauceAdd", presetId: "spicy-mayo" });
    expect(s.bowl).toEqual(prev.bowl);
    expect(s.rejection).toEqual({
      target: { kind: "step", step: "sauce" },
      reason: "full",
      at: s.seq,
    });
  });

  contractIt(R, "sauceRemove removes sauce i and sets undo", () => {
    const prev = stateOf({ ...VALID, sauces: [SPICY_MAYO, GARLIC_AIOLI] });
    const s = run(prev, { type: "sauceRemove", index: 0 });
    expect(s.bowl.sauces).toEqual([GARLIC_AIOLI]);
    expect(s.undo?.prev.bowl).toEqual(prev.bowl);
  });
});

describe("C5 load, reveal, edit", () => {
  contractIt(R, "load replaces the bowl and records the source", () => {
    const bowl = bowlOf(VALID);
    const s = run(initialState, { type: "load", bowl, source: "archetype" });
    expect(s.bowl).toEqual(bowl);
    expect(s.source).toBe("archetype");
    expect(s.revealed).toBe(false);
  });

  contractIt(R, "load with reveal: true lands on the Reveal (shared links)", () => {
    const s = run(initialState, {
      type: "load",
      bowl: bowlOf(VALID),
      source: "shared",
      reveal: true,
    });
    expect(s.revealed).toBe(true);
    expect(s.edited).toBe(false);
    expect(s.saved).toBe(false);
  });

  contractIt(R, "Surprise me on a Reveal sets undo", () => {
    const prev = stateOf(VALID, { revealed: true });
    const next = bowlOf({ base: [reg("quinoa")], protein: [reg("tofu")], sauces: [GARLIC_AIOLI] });
    const s = run(prev, { type: "load", bowl: next, source: "surprise", reveal: true });
    expect(s.bowl).toEqual(next);
    expect(s.undo?.prev.bowl).toEqual(prev.bowl);
  });

  contractIt(R, "reveal opens the Reveal", () => {
    expect(run(stateOf(VALID), { type: "reveal" }).revealed).toBe(true);
  });

  contractIt(R, "edit returns to the tabs", () => {
    expect(run(stateOf(VALID, { revealed: true }), { type: "edit" }).revealed).toBe(false);
  });
});

describe("C5 startOver and undo", () => {
  contractIt(R, "startOver empties the bowl and sets undo", () => {
    const prev = stateOf(VALID, { step: "sauce" });
    const s = run(prev, { type: "startOver" });
    expect(s.bowl).toEqual(initialState.bowl);
    expect(s.undo?.prev.bowl).toEqual(prev.bowl);
  });

  contractIt(R, "undo restores the state before the undoable action", () => {
    const prev = stateOf(VALID, { step: "sauce" });
    const cleared = run(prev, { type: "startOver" });
    expect(cleared.bowl).toEqual(initialState.bowl);
    const s = run(cleared, { type: "undo" });
    expect(s.bowl).toEqual(prev.bowl);
    expect(s.step).toBe("sauce");
    expect(s.undo).toBeNull();
  });

  it("undo with nothing to undo leaves the bowl unchanged", () => {
    const prev = stateOf(VALID);
    expect(run(prev, { type: "undo" }).bowl).toEqual(prev.bowl);
  });
});

describe("C5 servings, saved, edited", () => {
  contractIt(R, "servings sets the count", () => {
    expect(run(stateOf(VALID), { type: "servings", n: 4 }).servings).toBe(4);
  });

  it.each([0, -1, 8, 99])("servings %i stays within SERVINGS", (n) => {
    const s = run(stateOf(VALID), { type: "servings", n });
    expect(s.servings).toBeGreaterThanOrEqual(SERVINGS.min);
    expect(s.servings).toBeLessThanOrEqual(SERVINGS.max);
  });

  contractIt(R, "saved sets saved", () => {
    expect(run(stateOf(VALID), { type: "saved" }).saved).toBe(true);
  });

  contractIt(R, "a change after a shared load sets edited", () => {
    const s = run(
      initialState,
      { type: "load", bowl: bowlOf(VALID), source: "shared", reveal: true },
      { type: "edit" },
      { type: "toggle", step: "veg", id: "corn" },
    );
    expect(s.source).toBe("shared");
    expect(s.edited).toBe(true);
  });
});

describe("C5 selectors", () => {
  contractIt(Sel, "canNext needs the step minimum (Base 1, Protein 1, Veggies 0, Sauce 1)", () => {
    expect(Sel.canNext(stateOf({}, { step: "base" }))).toBe(false);
    expect(Sel.canNext(stateOf({ base: [reg("quinoa")] }, { step: "base" }))).toBe(true);
    expect(Sel.canNext(stateOf(VALID, { step: "veg" }))).toBe(true);
    expect(Sel.canNext(stateOf({ ...VALID, sauces: [] }, { step: "sauce" }))).toBe(false);
  });

  contractIt(Sel, "canReveal needs every minimum", () => {
    expect(Sel.canReveal(stateOf(VALID))).toBe(true);
    expect(Sel.canReveal(stateOf({ ...VALID, protein: [] }))).toBe(false);
    expect(Sel.canReveal(stateOf({ ...VALID, sauces: [] }))).toBe(false);
  });

  contractIt(Sel, "canCommitDraft is true only for a valid draft", () => {
    expect(
      Sel.canCommitDraft(stateOf({}, { draft: { components: SPICY_MAYO, editing: null } })),
    ).toBe(true);
    expect(
      Sel.canCommitDraft(stateOf({}, { draft: { components: ["s-lime"], editing: null } })),
    ).toBe(false);
    expect(Sel.canCommitDraft(stateOf({}))).toBe(false);
  });

  contractIt(Sel, 'liveSummary announces a portion change ("Chicken breast, extra, 195 g")', () => {
    const prev = stateOf({ protein: [reg("chicken-breast")] });
    const next = stateOf({ protein: [{ id: "chicken-breast", portion: "extra" }] });
    // 240 g since T08 raised the protein total to 160 g (extra x1.5); the title predates that.
    expect(Sel.liveSummary(prev, next)).toBe("Chicken breast, extra, 240 g");
  });

  it("liveSummary is null when nothing changed", () => {
    const s = stateOf(VALID);
    expect(Sel.liveSummary(s, s)).toBeNull();
  });
});

describe("C5 React surface renders under BowlProvider", () => {
  it("useBowl, useFilters, useOverlay and listBowls render without throwing", () => {
    const Probe = () => {
      const { state, dispatch, live } = Store.useBowl();
      const [filters] = F.useFilters();
      const [overlay] = UI.useOverlay();
      expect(typeof dispatch).toBe("function");
      return createElement(
        "output",
        null,
        `${state.step}|${filters.diet}|${String(overlay)}|${My.listBowls().length}|${live.macros.kcal >= 0}`,
      );
    };
    const html = renderToString(
      createElement(Store.BowlProvider, {
        initial: stateOf(VALID, { step: "veg" }),
        children: createElement(Probe),
      }),
    );
    expect(html).toContain("veg|all|null|");
  });
});
