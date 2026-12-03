// Allergen tag copy (spec: Diet and allergens; W12). One label and a one-line description per
// allergen, shared by the tags, the legend and anything else that names an allergen.
import type { Allergen } from "../../contracts/domain.ts";

export type TagInfo = { label: string; description: string };

export const ALLERGEN_INFO: Readonly<Record<Allergen, TagInfo>> = {
  peanut: { label: "Peanut", description: "Peanuts, peanut butter, peanut sauce" },
  treenut: { label: "Tree nut", description: "Almonds, cashews, walnuts" },
  sesame: { label: "Sesame", description: "Sesame oil, seeds, tahini" },
  soy: { label: "Soy", description: "Soy sauce, tofu, tempeh, edamame" },
  gluten: { label: "Gluten", description: "Wheat: couscous, seitan, most soy sauce" },
  dairy: { label: "Dairy", description: "Yogurt, sour cream, paneer" },
  egg: { label: "Egg", description: "Eggs, mayo, Kewpie, aioli" },
  fish: { label: "Fish", description: "Salmon, tuna" },
  shellfish: { label: "Shellfish", description: "Shrimp" },
};

export const NO_ALLERGENS: TagInfo = {
  label: "No major allergens",
  description: "None of the 9 above",
};

/** "soy", "soy and gluten", "soy, gluten and egg": lowercase, for running text. */
export function allergenList(list: readonly Allergen[]): string {
  const names = list.map((a) => ALLERGEN_INFO[a].label.toLowerCase());
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1) ?? ""}`;
}
