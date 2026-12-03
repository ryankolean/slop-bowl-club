// Contract C4 (docs/factory/contracts.md), spec: goal 13 and Macro sanity.
import type { Bowl, Macros, Step } from "../contracts/domain.ts";
import { CATEGORY_GRAMS } from "../contracts/constants.ts";
import { componentById, ingredientById } from "../data/index.ts";
import { pickGrams } from "./grams.ts";

const KEYS = ["kcal", "protein", "carbs", "fat", "fiber"] as const;
const STEPS: readonly Step[] = ["base", "protein", "veg"];

// One bowl, unrounded: per100g x the pick's grams from pickGrams (the rounded grams the recipe
// shows), plus each sauce scaled linearly so its components total 40 g.
export function bowlMacros(bowl: Bowl): Macros {
  const sum: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  const grams = pickGrams(bowl);
  for (const step of STEPS) {
    bowl[step].forEach((p, i) => {
      const item = ingredientById(p.id);
      if (!item) throw new Error(`unknown ingredient ${p.id}`);
      const g = grams[step][i] ?? 0;
      for (const k of KEYS) sum[k] += (item.per100g[k] * g) / 100;
    });
  }
  for (const sauce of bowl.sauces) {
    const parts = sauce.map((id) => {
      const c = componentById(id);
      if (!c) throw new Error(`unknown sauce component ${id}`);
      return c;
    });
    const total = parts.reduce((g, c) => g + c.grams, 0);
    // An empty sauce has nothing to scale.
    const scale = total > 0 ? CATEGORY_GRAMS.sauce / total : 0;
    for (const c of parts) for (const k of KEYS) sum[k] += c.macros[k] * scale;
  }
  return sum;
}

// Display rounding: kcal, protein, carbs and fat to integers, fiber to 1 decimal (0.5 rounds up).
export function roundMacros(m: Macros): Macros {
  return {
    kcal: Math.round(m.kcal),
    protein: Math.round(m.protein),
    carbs: Math.round(m.carbs),
    fat: Math.round(m.fat),
    fiber: Math.round(m.fiber * 10) / 10,
  };
}
