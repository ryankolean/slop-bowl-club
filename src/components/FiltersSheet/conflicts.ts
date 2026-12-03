// Text and remove action for a bowl item the filters now exclude (spec, Diet and allergens: it
// stays in the bowl with a warning and a one-tap remove; W04 item 4).
import type { Allergen, Bowl, Filters } from "../../contracts/domain.ts";
import { componentById, ingredientById } from "../../data/index.ts";
import type { BowlAction } from "../../state/types.ts";
import { ALLERGEN_LABEL } from "../FilterBar/index.ts";

export function itemName(id: string): string {
  return ingredientById(id)?.name ?? componentById(id)?.name ?? id;
}

// "sesame", "sesame and soy", "sesame, soy and fish".
function list(words: string[]): string {
  if (words.length < 2) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1) ?? ""}`;
}

/**
 * Allergen reasons: "Chicken thigh: contains sesame, which you filtered out".
 * A diet reason: "Your bowl has chicken thigh, which isn't vegetarian".
 */
export function conflictText(id: string, reasons: Allergen[] | ["diet"], f: Filters): string {
  const name = itemName(id);
  if (reasons[0] === "diet") {
    const diet = f.diet === "all" ? "in your filters" : f.diet;
    return `Your bowl has ${name.toLowerCase()}, which isn't ${diet}`;
  }
  const allergens = (reasons as Allergen[]).map((a) => ALLERGEN_LABEL[a].toLowerCase());
  return `${name}: contains ${list(allergens)}, which you filtered out`;
}

/**
 * The reducer action that drops the item: deselect an ingredient, or remove the first sauce that
 * holds the component (a component in two sauces shows its warning again for the second one).
 * Both set `undo`, so the caller can offer Undo.
 */
export function removeAction(bowl: Bowl, id: string): BowlAction | null {
  const ingredient = ingredientById(id);
  if (ingredient) {
    const picked = bowl[ingredient.step].some((p) => p.id === id);
    return picked ? { type: "toggle", step: ingredient.step, id } : null;
  }
  const index = bowl.sauces.findIndex((s) => s.includes(id));
  return index === -1 ? null : { type: "sauceRemove", index };
}
