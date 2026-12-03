// Contract C4 (docs/factory/contracts.md). Feeds the protein meter and the bowl mid-build.
import type { Bowl, DerivedBowl, Macros, Step } from "../contracts/domain.ts";
import { mixColor, sauceStyle } from "./colormix.ts";
import { bowlMacros } from "./macros.ts";
import { matchPreset, sauceName } from "./matcher.ts";
import { pickGrams } from "./grams.ts";

// Like deriveBowl but for a partial bowl mid-build (no encode, so no name).
export function liveBowl(bowl: Bowl): {
  macros: Macros;
  grams: Record<Step, number[]>;
  sauces: DerivedBowl["sauces"];
} {
  return {
    macros: bowlMacros(bowl),
    grams: pickGrams(bowl),
    sauces: bowl.sauces.map((s) => ({
      name: sauceName(s),
      presetId: matchPreset(s)?.id ?? null,
      color: mixColor(s),
      style: sauceStyle(s),
    })),
  };
}
