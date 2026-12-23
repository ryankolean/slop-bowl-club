// Contract C2: sauce components in the spec's table order (base, heat, acid, sweet, aromatic).
// `grams` is the weight of the default amount and `macros` are for that amount (USDA
// FoodData Central, ids in sources.ts). A sauce is scaled so its components total 40 g.
import type { Macros, SauceComponent } from "../contracts/domain.ts";
import { codeOf } from "./registry.ts";

type Row = Omit<SauceComponent, "code" | "macros">;

const m = (kcal: number, protein: number, carbs: number, fat: number, fiber: number): Macros => ({
  kcal,
  protein,
  carbs,
  fat,
  fiber,
});

const part = (row: Row, macros: Macros): SauceComponent => ({
  ...row,
  code: codeOf(row.id),
  macros,
});

// One row per component reads as a table; prettier would split each call over many lines.
// prettier-ignore
export const SAUCE_COMPONENTS: readonly SauceComponent[] = [
  part({ id: "s-mayo", name: "Mayo", slot: "base", style: "drizzle", color: "#f4ecd2", colorWeight: 3, amount: 1, unit: "tbsp", grams: 13.8, diet: "vegetarian", allergens: ["egg"], grocerySection: "pantry" }, m(94, 0.1, 0.1, 10.3, 0)),
  part({ id: "s-kewpie", name: "Kewpie mayo", slot: "base", style: "drizzle", color: "#f2e2b6", colorWeight: 3, amount: 1, unit: "tbsp", grams: 12, diet: "vegetarian", allergens: ["egg"], grocerySection: "pantry" }, m(100, 0.3, 0.3, 11, 0)),
  part({ id: "s-yogurt", name: "Greek yogurt", slot: "base", style: "dollop", color: "#f7f5ee", colorWeight: 3, amount: 0.25, unit: "cup", grams: 70, diet: "vegetarian", allergens: ["dairy"], grocerySection: "protein" }, m(68, 6.3, 2.8, 3.5, 0)),
  part({ id: "s-sour-cream", name: "Sour cream", slot: "base", style: "dollop", color: "#f8f6ef", colorWeight: 3, amount: 2, unit: "tbsp", grams: 24, diet: "vegetarian", allergens: ["dairy"], grocerySection: "protein" }, m(47, 0.6, 1.1, 4.7, 0)),
  part({ id: "s-tahini", name: "Tahini", slot: "base", style: "drizzle", color: "#d9b98a", colorWeight: 3, amount: 1, unit: "tbsp", grams: 15, diet: "vegan", allergens: ["sesame"], grocerySection: "pantry" }, m(89, 2.6, 3.2, 8.1, 1.4)),
  part({ id: "s-peanut-butter", name: "Peanut butter", slot: "base", style: "drizzle", color: "#b07a3e", colorWeight: 6, amount: 1, unit: "tbsp", grams: 16, diet: "vegan", allergens: ["peanut"], grocerySection: "pantry" }, m(94, 3.5, 3.5, 8, 0.9)),
  part({ id: "s-olive-oil", name: "Olive oil", slot: "base", style: "drizzle", color: "#c9b94a", colorWeight: 2, amount: 1, unit: "tbsp", grams: 13.5, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(119, 0, 0, 13.5, 0)),
  part({ id: "s-soy", name: "Soy sauce", slot: "base", style: "drizzle", color: "#4a2a14", colorWeight: 6, amount: 1, unit: "tbsp", grams: 16, diet: "vegan", allergens: ["soy", "gluten"], grocerySection: "pantry" }, m(8.5, 1.3, 0.8, 0.1, 0.1)),
  part({ id: "s-honey-base", name: "Honey", slot: "base", style: "drizzle", color: "#e0a526", colorWeight: 3, amount: 1, unit: "tbsp", grams: 21, diet: "vegetarian", allergens: [], grocerySection: "pantry" }, m(64, 0.1, 17.3, 0, 0)),
  part({ id: "s-salsa-verde", name: "Salsa verde", slot: "base", style: "dollop", color: "#7a9a3a", colorWeight: 3, amount: 2, unit: "tbsp", grams: 30, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(11, 0.5, 2, 0.1, 0.5)),

  part({ id: "s-sriracha", name: "Sriracha", slot: "heat", color: "#d8321e", colorWeight: 2, amount: 1, unit: "tsp", grams: 6, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(5.6, 0.1, 1.2, 0.1, 0.1)),
  part({ id: "s-gochujang", name: "Gochujang", slot: "heat", color: "#b3261e", colorWeight: 5, amount: 1, unit: "tbsp", grams: 20, diet: "vegan", allergens: ["soy", "gluten"], grocerySection: "pantry" }, m(42, 1, 9, 0.4, 0.4)),
  part({ id: "s-chipotle", name: "Chipotle in adobo", slot: "heat", color: "#7b2d16", colorWeight: 2, amount: 1, unit: "piece", grams: 10, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(7, 0.2, 1.3, 0.2, 0.5)),
  part({ id: "s-chili-crisp", name: "Chili crisp", slot: "heat", color: "#9e2a12", colorWeight: 2, amount: 1, unit: "tsp", grams: 5, diet: "vegan", allergens: ["soy"], grocerySection: "pantry" }, m(30, 0.3, 0.6, 3, 0.2)),
  part({ id: "s-buffalo", name: "Buffalo hot sauce", slot: "heat", color: "#e0561f", colorWeight: 2, amount: 1, unit: "tbsp", grams: 15, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(2, 0.1, 0.2, 0.1, 0.1)),
  part({ id: "s-chili-flakes", name: "Chili flakes", slot: "heat", color: "#b83a1b", colorWeight: 1, amount: 0.5, unit: "tsp", grams: 0.9, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(3, 0.1, 0.5, 0.1, 0.3)),
  part({ id: "s-jalapeno", name: "Jalapeno", slot: "heat", color: "#4f8a2b", colorWeight: 1, amount: 1, unit: "piece", grams: 14, diet: "vegan", allergens: [], grocerySection: "produce" }, m(4, 0.1, 0.9, 0.1, 0.4)),

  part({ id: "s-lime", name: "Lime", slot: "acid", color: "#c4d96a", colorWeight: 0.3, amount: 1, unit: "tbsp", grams: 15, diet: "vegan", allergens: [], grocerySection: "produce" }, m(4, 0.1, 1.3, 0, 0.1)),
  part({ id: "s-lemon", name: "Lemon", slot: "acid", color: "#f2e36b", colorWeight: 0.3, amount: 1, unit: "tbsp", grams: 15, diet: "vegan", allergens: [], grocerySection: "produce" }, m(3, 0.1, 1, 0, 0)),
  part({ id: "s-rice-vinegar", name: "Rice vinegar", slot: "acid", color: "#f1ead2", colorWeight: 0.2, amount: 1, unit: "tbsp", grams: 15, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(3, 0, 0.1, 0, 0)),
  part({ id: "s-cider-vinegar", name: "Apple cider vinegar", slot: "acid", color: "#d9a54a", colorWeight: 0.3, amount: 1, unit: "tsp", grams: 5, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(1, 0, 0, 0, 0)),
  part({ id: "s-pickle-brine", name: "Pickle brine", slot: "acid", color: "#d6d48a", colorWeight: 0.3, amount: 1, unit: "tbsp", grams: 15, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(2, 0, 0.4, 0, 0)),

  part({ id: "s-honey", name: "Honey", slot: "sweet", color: "#e0a526", colorWeight: 1.5, amount: 1, unit: "tsp", grams: 7, diet: "vegetarian", allergens: [], grocerySection: "pantry" }, m(21, 0, 5.8, 0, 0)),
  part({ id: "s-brown-sugar", name: "Brown sugar", slot: "sweet", color: "#9a6a35", colorWeight: 1, amount: 1, unit: "tsp", grams: 4.6, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(17, 0, 4.5, 0, 0)),
  part({ id: "s-maple", name: "Maple syrup", slot: "sweet", color: "#b5651d", colorWeight: 2, amount: 1, unit: "tsp", grams: 6.7, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(17, 0, 4.5, 0, 0)),
  part({ id: "s-orange-juice", name: "Orange juice", slot: "sweet", color: "#f59a23", colorWeight: 7, amount: 2, unit: "tbsp", grams: 31, diet: "vegan", allergens: [], grocerySection: "produce" }, m(14, 0.2, 3.2, 0.1, 0.1)),
  part({ id: "s-ketchup", name: "Ketchup", slot: "sweet", color: "#c1271d", colorWeight: 2, amount: 1, unit: "tbsp", grams: 17, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(17, 0.2, 4.6, 0, 0.1)),

  part({ id: "s-garlic", name: "Garlic", slot: "aromatic", color: "#efe6cf", colorWeight: 0.2, amount: 1, unit: "clove", grams: 3, diet: "vegan", allergens: [], grocerySection: "produce" }, m(4.5, 0.2, 1, 0, 0.1)),
  part({ id: "s-ginger", name: "Ginger", slot: "aromatic", color: "#e3c98a", colorWeight: 0.2, amount: 1, unit: "tsp", grams: 2, diet: "vegan", allergens: [], grocerySection: "produce" }, m(1.6, 0, 0.4, 0, 0)),
  part({ id: "s-dill", name: "Dill", slot: "aromatic", color: "#6f9a3c", colorWeight: 0.2, amount: 1, unit: "tbsp", grams: 1, diet: "vegan", allergens: [], grocerySection: "produce" }, m(0.4, 0, 0.1, 0, 0)),
  part({ id: "s-cilantro", name: "Cilantro", slot: "aromatic", color: "#3f8f3a", colorWeight: 2, amount: 2, unit: "tbsp", grams: 2, diet: "vegan", allergens: [], grocerySection: "produce" }, m(0.5, 0, 0.1, 0, 0.1)),
  part({ id: "s-scallion", name: "Scallion", slot: "aromatic", color: "#6aa84f", colorWeight: 0.2, amount: 1, unit: "tbsp", grams: 6, diet: "vegan", allergens: [], grocerySection: "produce" }, m(2, 0.1, 0.4, 0, 0.2)),
  part({ id: "s-sesame-oil", name: "Sesame oil", slot: "aromatic", color: "#a8742c", colorWeight: 0.5, amount: 1, unit: "tsp", grams: 4.5, diet: "vegan", allergens: ["sesame"], grocerySection: "pantry" }, m(40, 0, 0, 4.5, 0)),
  part({ id: "s-cumin", name: "Cumin", slot: "aromatic", color: "#8a5a2b", colorWeight: 0.5, amount: 0.25, unit: "tsp", grams: 0.5, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(2, 0.1, 0.2, 0.1, 0.1)),
  part({ id: "s-paprika", name: "Smoked paprika", slot: "aromatic", color: "#a5321c", colorWeight: 0.5, amount: 0.25, unit: "tsp", grams: 0.6, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(2, 0.1, 0.3, 0.1, 0.2)),
  part({ id: "s-mirin", name: "Mirin", slot: "aromatic", color: "#e8d08a", colorWeight: 0.3, amount: 1, unit: "tbsp", grams: 18, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(43, 0, 7.7, 0, 0)),
  part({ id: "s-onion-powder", name: "Onion powder", slot: "aromatic", color: "#e8d6a8", colorWeight: 0.2, amount: 0.25, unit: "tsp", grams: 0.6, diet: "vegan", allergens: [], grocerySection: "pantry" }, m(2, 0.1, 0.5, 0, 0.1)),
  part({ id: "s-cucumber", name: "Grated cucumber", slot: "aromatic", color: "#a8c98a", colorWeight: 0.2, amount: 2, unit: "tbsp", grams: 30, diet: "vegan", allergens: [], grocerySection: "produce" }, m(5, 0.2, 1.1, 0, 0.2)),
  part({ id: "s-sesame-seeds", name: "Sesame seeds", slot: "aromatic", color: "#e9dcb5", colorWeight: 0.2, amount: 1, unit: "tsp", grams: 3, diet: "vegan", allergens: ["sesame"], grocerySection: "pantry" }, m(17, 0.5, 0.7, 1.5, 0.4)),
];
