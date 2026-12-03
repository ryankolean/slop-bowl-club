// Contract C2: the catalog's public surface. Consumers import from here, not the files behind it.
import type { Ingredient, SauceComponent } from "../contracts/domain.ts";
import { INGREDIENTS } from "./ingredients.ts";
import { SAUCE_COMPONENTS } from "./sauces.ts";

export { ARCHETYPES } from "./archetypes.ts";
export { INGREDIENTS } from "./ingredients.ts";
export { PRESETS } from "./presets.ts";
export { REGISTRY, type RegistryEntry } from "./registry.ts";
export { SAUCE_COMPONENTS } from "./sauces.ts";
export { CHECKED, SOURCES } from "./sources.ts";

const ingredients = new Map(INGREDIENTS.map((i) => [i.id, i]));
const components = new Map(SAUCE_COMPONENTS.map((c) => [c.id, c]));
const byCode = new Map<number, Ingredient | SauceComponent>(
  [...INGREDIENTS, ...SAUCE_COMPONENTS].map((x) => [x.code, x]),
);

export function ingredientById(id: string): Ingredient | undefined {
  return ingredients.get(id);
}

export function componentById(id: string): SauceComponent | undefined {
  return components.get(id);
}

// Retired items stay here on purpose: old share codes must still decode.
export function itemByCode(code: number): Ingredient | SauceComponent | undefined {
  return byCode.get(code);
}
