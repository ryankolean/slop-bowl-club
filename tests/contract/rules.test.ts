// Contract C3 selection rules (docs/factory/contracts.md). Behavior comes from the design spec,
// docs/superpowers/specs/2026-11-30-slop-bowl-club-design.md (Steps and selection rules, Sauce
// station). Violation order is not part of the contract, so lists compare as sets.
import { describe, expect } from "vitest";
import type { Bowl, BuilderStep, Pick, Portion, Sauce, Slot } from "../../src/contracts/domain.ts";
import { SELECTION, SLOT_LIMITS } from "../../src/contracts/constants.ts";
import { ARCHETYPES, PRESETS } from "../../src/data/index.ts";
import * as Rules from "../../src/lib/rules.ts";
import type { RuleViolation } from "../../src/lib/rules.ts";
import { contractIt } from "./helpers.ts";

const { validateBowl, validateSauce } = Rules;

const pk = (id: string, portion: Portion = "regular"): Pick => ({ id, portion });
const picks = (...ids: string[]): Pick[] => ids.map((id) => pk(id));

const AIOLI: Sauce = ["s-mayo", "s-lemon", "s-garlic"];
const SPICY_MAYO: Sauce = ["s-kewpie", "s-sriracha", "s-lime"];
// One base, one protein, no veg, one sauce: every minimum met exactly.
const MIN: Bowl = { base: picks("rice-jasmine"), protein: picks("tofu"), veg: [], sauces: [AIOLI] };
const bowlOf = (b: Partial<Bowl>): Bowl => ({ ...MIN, ...b });

const sameSet = (actual: RuleViolation[], expected: unknown[]): void => {
  expect(actual).toHaveLength(expected.length);
  expect(actual).toEqual(expect.arrayContaining(expected));
};

const count = (step: BuilderStep, actual: number): RuleViolation => ({
  kind: "count",
  step,
  min: SELECTION[step].min,
  max: SELECTION[step].max,
  actual,
});

describe("C3 validateBowl: archetypes", () => {
  for (const a of ARCHETYPES) {
    contractIt(Rules, `accepts the ${a.slug} archetype and rejects it without a base`, () => {
      expect(validateBowl(a.bowl)).toEqual([]);
      expect(validateBowl({ ...a.bowl, base: [] })).toEqual([count("base", 0)]);
    });
  }
});

describe("C3 validateBowl: step counts", () => {
  const BASES = ["rice-jasmine", "quinoa", "couscous"];
  const PROTEINS = ["tofu", "salmon", "eggs"];
  const VEG = ["cucumber", "avocado", "corn", "broccoli", "carrot"];
  const SAUCES = [AIOLI, SPICY_MAYO, ["s-yogurt", "s-dill"]];

  contractIt(Rules, "allows 1 or 2 bases and rejects 0 or 3", () => {
    expect(validateBowl(bowlOf({ base: picks(...BASES.slice(0, 1)) }))).toEqual([]);
    expect(validateBowl(bowlOf({ base: picks(...BASES.slice(0, 2)) }))).toEqual([]);
    expect(validateBowl(bowlOf({ base: [] }))).toEqual([count("base", 0)]);
    expect(validateBowl(bowlOf({ base: picks(...BASES) }))).toEqual([count("base", 3)]);
  });

  contractIt(Rules, "allows 1 or 2 proteins and rejects 0 or 3", () => {
    expect(validateBowl(bowlOf({ protein: picks(...PROTEINS.slice(0, 2)) }))).toEqual([]);
    expect(validateBowl(bowlOf({ protein: [] }))).toEqual([count("protein", 0)]);
    expect(validateBowl(bowlOf({ protein: picks(...PROTEINS) }))).toEqual([count("protein", 3)]);
  });

  contractIt(Rules, "allows 0 to 4 veg and rejects a 5th", () => {
    expect(validateBowl(bowlOf({ veg: [] }))).toEqual([]);
    expect(validateBowl(bowlOf({ veg: picks(...VEG.slice(0, 4)) }))).toEqual([]);
    expect(validateBowl(bowlOf({ veg: picks(...VEG) }))).toEqual([count("veg", 5)]);
  });

  contractIt(Rules, "allows 1 or 2 sauces and rejects 0 or 3", () => {
    expect(validateBowl(bowlOf({ sauces: SAUCES.slice(0, 2) }))).toEqual([]);
    expect(validateBowl(bowlOf({ sauces: [] }))).toEqual([count("sauce", 0)]);
    expect(validateBowl(bowlOf({ sauces: SAUCES }))).toEqual([count("sauce", 3)]);
  });

  contractIt(Rules, "reports every broken step at once", () => {
    sameSet(validateBowl(bowlOf({ base: [], veg: picks(...VEG) })), [
      count("base", 0),
      count("veg", 5),
    ]);
  });
});

// Each row: a sauce exactly at the slot's limit, and one past it.
const SLOT_CASES: { slot: Slot; atLimit: Sauce; broken: Sauce; actual: number }[] = [
  { slot: "base", atLimit: ["s-mayo"], broken: ["s-garlic"], actual: 0 },
  { slot: "base", atLimit: ["s-mayo"], broken: ["s-mayo", "s-kewpie"], actual: 2 },
  {
    slot: "heat",
    atLimit: ["s-mayo", "s-sriracha", "s-gochujang"],
    broken: ["s-mayo", "s-sriracha", "s-gochujang", "s-chili-flakes"],
    actual: 3,
  },
  {
    slot: "acid",
    atLimit: ["s-mayo", "s-lime", "s-lemon"],
    broken: ["s-mayo", "s-lime", "s-lemon", "s-rice-vinegar"],
    actual: 3,
  },
  {
    slot: "sweet",
    atLimit: ["s-mayo", "s-honey"],
    broken: ["s-mayo", "s-honey", "s-maple"],
    actual: 2,
  },
  {
    slot: "aromatic",
    atLimit: ["s-mayo", "s-garlic", "s-ginger", "s-dill"],
    broken: ["s-mayo", "s-garlic", "s-ginger", "s-dill", "s-cilantro"],
    actual: 4,
  },
];

describe("C3 validateSauce: slot limits", () => {
  for (const c of SLOT_CASES) {
    const { min, max } = SLOT_LIMITS[c.slot];
    contractIt(Rules, `rejects ${c.actual} ${c.slot} components (limit ${min} to ${max})`, () => {
      expect(validateSauce(c.atLimit)).toEqual([]);
      // validateSauce has no position in a bowl, so its `sauce` index is left open.
      expect(validateSauce(c.broken)).toEqual([
        expect.objectContaining({ kind: "slot", slot: c.slot, min, max, actual: c.actual }),
      ]);
    });

    contractIt(
      Rules,
      `reports ${c.actual} ${c.slot} components in the 2nd sauce as sauce 1`,
      () => {
        expect(validateBowl(bowlOf({ sauces: [AIOLI, c.atLimit] }))).toEqual([]);
        expect(validateBowl(bowlOf({ sauces: [AIOLI, c.broken] }))).toEqual([
          { kind: "slot", sauce: 1, slot: c.slot, min, max, actual: c.actual },
        ]);
      },
    );
  }

  contractIt(Rules, "rejects a sauce with no components as missing its base", () => {
    expect(validateSauce(AIOLI)).toEqual([]);
    expect(validateSauce([])).toEqual([
      expect.objectContaining({ kind: "slot", slot: "base", min: 1, max: 1, actual: 0 }),
    ]);
  });

  contractIt(
    Rules,
    "accepts the fullest sauce: 1 base, 2 heat, 2 acid, 1 sweet, 3 aromatics",
    () => {
      const full = [
        ...["s-mayo", "s-sriracha", "s-gochujang", "s-lime", "s-lemon"],
        ...["s-honey", "s-garlic", "s-ginger", "s-dill"],
      ];
      expect(validateSauce(full)).toEqual([]);
      expect(validateSauce([...full, "s-cilantro"])).toEqual([
        expect.objectContaining({ kind: "slot", slot: "aromatic", actual: 4 }),
      ]);
    },
  );
});

describe("C3 validateSauce: presets", () => {
  for (const p of PRESETS) {
    const extraBase = p.components.includes("s-olive-oil") ? "s-mayo" : "s-olive-oil";
    contractIt(Rules, `accepts the ${p.id} preset and rejects it with a 2nd base`, () => {
      expect(validateSauce(p.components)).toEqual([]);
      expect(validateSauce([...p.components, extraBase])).toEqual([
        expect.objectContaining({ kind: "slot", slot: "base", min: 1, max: 1, actual: 2 }),
      ]);
    });
  }
});

describe("C3 duplicates", () => {
  contractIt(Rules, "rejects the same base twice, whatever the portions", () => {
    expect(validateBowl(bowlOf({ base: [pk("quinoa"), pk("quinoa", "extra")] }))).toEqual([
      { kind: "duplicate", step: "base", id: "quinoa" },
    ]);
  });

  contractIt(Rules, "rejects the same protein twice", () => {
    expect(validateBowl(bowlOf({ protein: picks("salmon", "salmon") }))).toEqual([
      { kind: "duplicate", step: "protein", id: "salmon" },
    ]);
  });

  contractIt(Rules, "rejects the same veg twice", () => {
    expect(validateBowl(bowlOf({ veg: picks("corn", "carrot", "corn") }))).toEqual([
      { kind: "duplicate", step: "veg", id: "corn" },
    ]);
  });

  contractIt(Rules, "rejects the same component twice in one sauce", () => {
    const sauce = ["s-mayo", "s-garlic", "s-garlic"];
    expect(validateSauce(sauce)).toEqual([
      { kind: "duplicate", step: "component", id: "s-garlic" },
    ]);
    expect(validateBowl(bowlOf({ sauces: [sauce] }))).toEqual([
      { kind: "duplicate", step: "component", id: "s-garlic" },
    ]);
  });

  contractIt(Rules, "allows the same component in two different sauces", () => {
    expect(validateBowl(bowlOf({ sauces: [AIOLI, ["s-yogurt", "s-garlic"]] }))).toEqual([]);
    expect(validateBowl(bowlOf({ sauces: [AIOLI, ["s-yogurt", "s-garlic", "s-garlic"]] }))).toEqual(
      [{ kind: "duplicate", step: "component", id: "s-garlic" }],
    );
  });
});

describe("C3 unknown ids", () => {
  contractIt(Rules, "rejects an id that is in no catalog", () => {
    expect(validateBowl(bowlOf({ protein: picks("tofu", "not-a-real-item") }))).toEqual([
      { kind: "unknown", id: "not-a-real-item" },
    ]);
  });

  contractIt(Rules, "rejects a protein picked as a base", () => {
    expect(validateBowl(bowlOf({ base: picks("rice-jasmine", "chicken-thigh") }))).toEqual([
      { kind: "unknown", id: "chicken-thigh" },
    ]);
  });

  contractIt(Rules, "rejects a sauce component picked as a veg", () => {
    expect(validateBowl(bowlOf({ veg: picks("corn", "s-lime") }))).toEqual([
      { kind: "unknown", id: "s-lime" },
    ]);
  });

  contractIt(Rules, "rejects an ingredient used as a sauce component", () => {
    expect(validateSauce(["s-mayo", "corn"])).toEqual([{ kind: "unknown", id: "corn" }]);
    expect(validateBowl(bowlOf({ sauces: [["s-mayo", "corn"]] }))).toEqual([
      { kind: "unknown", id: "corn" },
    ]);
  });
});
