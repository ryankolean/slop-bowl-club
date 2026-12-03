// Contract C4 (docs/factory/contracts.md), spec: goal 16 (Meal prep mode).
import type { Bowl, GrocerySection, Step, Unit } from "../contracts/domain.ts";
import { componentById, ingredientById } from "../data/index.ts";
import { formatAmount, sauceRecipe } from "./fractions.ts";
import { pickGrams } from "./grams.ts";

export type GroceryLine = { section: GrocerySection; id: string; name: string; qty: string };

const SECTIONS: readonly GrocerySection[] = ["produce", "protein", "pantry"];
const STEPS: readonly Step[] = ["base", "protein", "veg"];

type Entry =
  | { kind: "grams"; section: GrocerySection; name: string; grams: number }
  | { kind: "amount"; section: GrocerySection; name: string; amount: number; unit: Unit };

// One line per item, grouped Produce, Protein, Pantry (first-seen order inside a section);
// quantities x servings. An ingredient picked twice sums its grams. A component in two sauces
// sums the two recipe amounts, which are already kitchen steps, so a component in one sauce
// shows exactly its sauceRecipe display.
export function groceryList(bowl: Bowl, servings: number): GroceryLine[] {
  const entries = new Map<string, Entry>();
  const grams = pickGrams(bowl);
  for (const step of STEPS) {
    bowl[step].forEach((p, i) => {
      const item = ingredientById(p.id);
      if (!item) throw new Error(`unknown ingredient ${p.id}`);
      const g = (grams[step][i] ?? 0) * servings;
      const prev = entries.get(p.id);
      if (prev?.kind === "grams") prev.grams += g;
      else
        entries.set(p.id, {
          kind: "grams",
          section: item.grocerySection,
          name: item.name,
          grams: g,
        });
    });
  }
  for (const sauce of bowl.sauces) {
    for (const line of sauceRecipe(sauce, servings)) {
      const prev = entries.get(line.id);
      const section = componentById(line.id)?.grocerySection;
      if (prev?.kind === "amount") prev.amount += line.amount;
      else if (section)
        entries.set(line.id, {
          kind: "amount",
          section,
          name: line.name,
          amount: line.amount,
          unit: line.unit,
        });
    }
  }
  const lines = [...entries].map(([id, e]) => ({
    section: e.section,
    id,
    name: e.name,
    qty: e.kind === "grams" ? `${e.grams} g` : formatAmount(e.amount, e.unit),
  }));
  return SECTIONS.flatMap((s) => lines.filter((l) => l.section === s));
}
