// What the station and the summary card say about one sauce: its kcal at 40 g and its allergens,
// computed through the bowl derivations so the numbers match the meter and the Reveal.
import { CATEGORY_GRAMS } from "../../contracts/constants.ts";
import type { Allergen, Sauce } from "../../contracts/domain.ts";
import { componentById } from "../../data/index.ts";
import { bowlAllergens } from "../../lib/diet.ts";
import { bowlMacros, roundMacros } from "../../lib/macros.ts";

export type SauceFacts = { grams: number; kcal: number; allergens: Allergen[] };

export function sauceFacts(sauce: Sauce): SauceFacts {
  const known = sauce.filter((id) => componentById(id) !== undefined);
  const bowl = { base: [], protein: [], veg: [], sauces: [known] };
  return {
    grams: known.length > 0 ? CATEGORY_GRAMS.sauce : 0,
    kcal: roundMacros(bowlMacros(bowl)).kcal,
    allergens: bowlAllergens(bowl),
  };
}

export const ALLERGEN_LABEL: Readonly<Record<Allergen, string>> = {
  peanut: "Peanut",
  treenut: "Tree nut",
  sesame: "Sesame",
  soy: "Soy",
  gluten: "Gluten",
  dairy: "Dairy",
  egg: "Egg",
  fish: "Fish",
  shellfish: "Shellfish",
};

/** Component names in the sauce's own order, unknown ids dropped. */
export function componentNames(sauce: Sauce): string[] {
  return sauce.flatMap((id) => componentById(id)?.name ?? []);
}
