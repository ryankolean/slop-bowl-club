// Contract C4 (docs/factory/contracts.md). Spec: Diet and allergens. Unknown ids are skipped, so
// the live panel can call these on a bowl mid-build.
import type {
  Allergen,
  Bowl,
  Diet,
  Ingredient,
  ProteinFamily,
  SauceComponent,
} from "../contracts/domain.ts";
import { ALLERGENS, DIET_RANK } from "../contracts/constants.ts";
import { componentById, ingredientById } from "../data/index.ts";

const DIETS = Object.keys(DIET_RANK) as Diet[];

function parts(bowl: Bowl): (Ingredient | SauceComponent)[] {
  const out: (Ingredient | SauceComponent)[] = [];
  for (const p of [...bowl.base, ...bowl.protein, ...bowl.veg]) {
    const x = ingredientById(p.id);
    if (x) out.push(x);
  }
  for (const id of bowl.sauces.flat()) {
    const x = componentById(id);
    if (x) out.push(x);
  }
  return out;
}

// The least permissive part (highest DIET_RANK), sauce components included.
export function bowlDiet(bowl: Bowl): Diet {
  const rank = parts(bowl).reduce((r, x) => Math.max(r, DIET_RANK[x.diet]), 0);
  return DIETS.find((d) => DIET_RANK[d] === rank) ?? "omni";
}

// Union of every part's allergens, in ALLERGENS order, unique.
export function bowlAllergens(bowl: Bowl): Allergen[] {
  const present = new Set(parts(bowl).flatMap((x) => x.allergens));
  return ALLERGENS.filter((a) => present.has(a));
}

// Bit i set for ALLERGENS[i].
export function allergenMask(list: Allergen[]): number {
  return ALLERGENS.reduce((m, a, i) => (list.includes(a) ? m | (1 << i) : m), 0);
}

// The first protein's family. Every valid bowl has one, so a missing one is a caller bug.
export function bowlFamily(bowl: Bowl): ProteinFamily {
  const family = ingredientById(bowl.protein[0]?.id ?? "")?.family;
  if (!family) throw new Error("bowlFamily needs a bowl with a known first protein");
  return family;
}
