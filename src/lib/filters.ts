// Contract C4 (docs/factory/contracts.md). Spec: Diet and allergens, filter bar.
import type {
  Allergen,
  Bowl,
  Filters,
  Ingredient,
  SauceComponent,
  SaucePreset,
} from "../contracts/domain.ts";
import { DIET_RANK } from "../contracts/constants.ts";
import { componentById, ingredientById } from "../data/index.ts";

// Highest DIET_RANK each diet filter lets through.
const DIET_LIMIT: Readonly<Record<Filters["diet"], number>> = {
  all: DIET_RANK.omni,
  vegetarian: DIET_RANK.vegetarian,
  vegan: DIET_RANK.vegan,
};

const dietFits = (item: Ingredient | SauceComponent, f: Filters): boolean =>
  DIET_RANK[item.diet] <= DIET_LIMIT[f.diet];

const filtered = (item: Ingredient | SauceComponent, f: Filters): Allergen[] =>
  item.allergens.filter((a) => f.freeOf.includes(a));

export function itemAllowed(item: Ingredient | SauceComponent, f: Filters): boolean {
  return dietFits(item, f) && filtered(item, f).length === 0;
}

// Allowed only if every component is. An unknown component cannot be checked, so it fails.
export function presetAllowed(p: SaucePreset, f: Filters): boolean {
  return p.components.every((id) => {
    const c = componentById(id);
    return c !== undefined && itemAllowed(c, f);
  });
}

// Bowl items the filters exclude, in bowl order, each id once (a component in two sauces is one
// warning). Reasons are the filtered allergens; ["diet"] only when the diet alone excludes it,
// since "Contains sesame, which you filtered out" is the more useful warning.
export function filterConflicts(
  bowl: Bowl,
  f: Filters,
): { id: string; reasons: Allergen[] | ["diet"] }[] {
  const items = [
    ...[...bowl.base, ...bowl.protein, ...bowl.veg].map((p) => ingredientById(p.id)),
    ...bowl.sauces.flat().map((id) => componentById(id)),
  ];
  const seen = new Set<string>();
  const out: { id: string; reasons: Allergen[] | ["diet"] }[] = [];
  for (const item of items) {
    if (!item || seen.has(item.id) || itemAllowed(item, f)) continue;
    seen.add(item.id);
    const allergens = filtered(item, f);
    out.push({ id: item.id, reasons: allergens.length > 0 ? allergens : ["diet"] });
  }
  return out;
}
