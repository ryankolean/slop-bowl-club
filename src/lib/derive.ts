// Contract C4 (docs/factory/contracts.md): the one call the Reveal, the Worker and the scripts
// use. It only composes the shared helpers, so derive, the live panel and the golden file agree.
import type { Bowl, DerivedBowl } from "../contracts/domain.ts";
import { mixColor, sauceStyle } from "./colormix.ts";
import { allergenMask, bowlAllergens, bowlDiet, bowlFamily } from "./diet.ts";
import { pickGrams } from "./grams.ts";
import { bowlMacros } from "./macros.ts";
import { matchPreset, sauceName } from "./matcher.ts";
import { bowlName } from "./name.ts";

// Needs a valid bowl: the name comes first, so an invalid one throws CodecError.
export function deriveBowl(bowl: Bowl): DerivedBowl {
  const name = bowlName(bowl);
  const allergens = bowlAllergens(bowl);
  return {
    name,
    diet: bowlDiet(bowl),
    allergens,
    allergenMask: allergenMask(allergens),
    family: bowlFamily(bowl),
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
