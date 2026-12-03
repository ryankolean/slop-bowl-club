// Contract C2: ingredients in UI order (bases, proteins, veg; the spec's Ingredient list order).
// Tags copy the spec table; tests/contract/catalog-spec.test.ts compares them row by row.
// per100g: USDA FoodData Central, cooked weight where the item is served cooked (ids in
// sources.ts). Approximate, as the About page says.
import type { Ingredient, Macros } from "../contracts/domain.ts";
import { codeOf } from "./registry.ts";

type Row = Omit<Ingredient, "code" | "per100g">;

const m = (kcal: number, protein: number, carbs: number, fat: number, fiber: number): Macros => ({
  kcal,
  protein,
  carbs,
  fat,
  fiber,
});

const item = (row: Row, per100g: Macros): Ingredient => ({ ...row, code: codeOf(row.id), per100g });

const base = (
  id: string,
  name: string,
  foodType: Ingredient["foodType"],
  prep: string,
  form: Ingredient["form"],
  allergens: Ingredient["allergens"],
  grocerySection: Ingredient["grocerySection"],
  per100g: Macros,
): Ingredient =>
  item(
    { id, name, step: "base", diet: "vegan", allergens, foodType, prep, form, grocerySection },
    per100g,
  );

const protein = (
  id: string,
  name: string,
  family: NonNullable<Ingredient["family"]>,
  foodType: Ingredient["foodType"],
  prep: string,
  form: Ingredient["form"],
  diet: Ingredient["diet"],
  allergens: Ingredient["allergens"],
  grocerySection: Ingredient["grocerySection"],
  per100g: Macros,
): Ingredient =>
  item(
    { id, name, step: "protein", diet, allergens, family, foodType, prep, form, grocerySection },
    per100g,
  );

const veg = (
  id: string,
  name: string,
  foodType: Ingredient["foodType"],
  prep: string,
  form: Ingredient["form"],
  diet: Ingredient["diet"],
  allergens: Ingredient["allergens"],
  per100g: Macros,
): Ingredient =>
  item(
    { id, name, step: "veg", diet, allergens, foodType, prep, form, grocerySection: "produce" },
    per100g,
  );

// One row per item reads as a table; prettier would split each call over a dozen lines.
// prettier-ignore
export const INGREDIENTS: readonly Ingredient[] = [
  base("rice-jasmine", "Jasmine rice", "grain", "steamed", "grain", [], "pantry", m(130, 2.7, 28.2, 0.3, 0.4)),
  base("rice-brown", "Brown rice", "grain", "steamed", "grain", [], "pantry", m(123, 2.7, 25.6, 1, 1.6)),
  base("rice-sushi", "Sushi rice", "grain", "seasoned", "grain", [], "pantry", m(130, 2.4, 28.7, 0.2, 0.3)),
  base("potato-crispy", "Crispy potatoes", "tuber", "roasted", "chunk", [], "produce", m(93, 2.5, 21.2, 0.1, 2.2)),
  base("sweet-potato", "Sweet potato", "tuber", "roasted", "chunk", [], "produce", m(90, 2, 20.7, 0.2, 3.3)),
  base("quinoa", "Quinoa", "grain", "simmered", "grain", [], "pantry", m(120, 4.4, 21.3, 1.9, 2.8)),
  base("noodle-rice", "Rice noodles", "noodle", "boiled", "shred", [], "pantry", m(108, 1.8, 24, 0.2, 1)),
  base("couscous", "Couscous", "grain", "steamed", "grain", ["gluten"], "pantry", m(112, 3.8, 23.2, 0.2, 1.4)),

  protein("chicken-breast", "Chicken breast", "poultry", "poultry", "grilled", "chunk", "omni", [], "protein", m(165, 31, 0, 3.6, 0)),
  protein("chicken-thigh", "Chicken thigh", "poultry", "poultry", "seared", "chunk", "omni", [], "protein", m(179, 24.8, 0, 8.2, 0)),
  protein("turkey-ground", "Ground turkey", "poultry", "poultry", "browned", "chunk", "omni", [], "protein", m(203, 27.4, 0, 10.4, 0)),
  protein("beef-ground", "Ground beef", "beef", "red meat", "browned", "chunk", "omni", [], "protein", m(230, 28.4, 0, 12, 0)),
  protein("steak", "Steak", "beef", "red meat", "seared, sliced", "slice", "omni", [], "protein", m(219, 29, 0, 10.5, 0)),
  protein("sausage-pork", "Pork sausage", "pork", "pork", "seared", "slice", "omni", [], "protein", m(325, 18.5, 1.4, 27.3, 0)),
  protein("salmon", "Salmon", "seafood", "fish", "roasted", "slice", "omni", ["fish"], "protein", m(206, 22.1, 0, 12.4, 0)),
  protein("shrimp", "Shrimp", "seafood", "shellfish", "sauteed", "chunk", "omni", ["shellfish"], "protein", m(99, 24, 0.2, 0.3, 0)),
  protein("tuna", "Tuna", "seafood", "fish", "raw (poke)", "chunk", "omni", ["fish"], "protein", m(109, 24.4, 0, 0.5, 0)),
  protein("tofu", "Tofu", "soy-seitan", "soy", "crispy", "chunk", "vegan", ["soy"], "protein", m(144, 17.3, 2.8, 8.7, 2.3)),
  protein("tempeh", "Tempeh", "soy-seitan", "soy", "pan-fried", "slice", "vegan", ["soy"], "protein", m(195, 19.9, 7.6, 11.4, 0)),
  protein("seitan", "Seitan", "soy-seitan", "wheat gluten", "seared", "chunk", "vegan", ["gluten"], "protein", m(132, 25, 4, 1.9, 0.6)),
  protein("beans-black", "Black beans", "beans-legumes", "legume", "simmered", "round", "vegan", [], "pantry", m(132, 8.9, 23.7, 0.5, 8.7)),
  protein("chickpeas", "Chickpeas", "beans-legumes", "legume", "roasted", "round", "vegan", [], "pantry", m(164, 8.9, 27.4, 2.6, 7.6)),
  protein("lentils", "Lentils", "beans-legumes", "legume", "simmered", "grain", "vegan", [], "pantry", m(116, 9, 20.1, 0.4, 7.9)),
  protein("eggs", "Eggs", "eggs-dairy", "egg", "jammy, halved", "slice", "vegetarian", ["egg"], "protein", m(155, 12.6, 1.1, 10.6, 0)),
  protein("paneer", "Paneer", "eggs-dairy", "cheese", "seared", "chunk", "vegetarian", ["dairy"], "protein", m(321, 25, 3.6, 25, 0)),

  veg("cucumber", "Cucumber", "vegetable", "raw", "slice", "vegan", [], m(15, 0.7, 3.6, 0.1, 0.5)),
  veg("avocado", "Avocado", "fruit", "raw", "slice", "vegan", [], m(160, 2, 8.5, 14.7, 6.7)),
  veg("snap-peas", "Snap peas", "legume pod", "raw", "slice", "vegan", [], m(42, 2.8, 7.6, 0.2, 2.6)),
  veg("fajita-veg", "Fajita peppers and onion", "vegetable", "charred", "slice", "vegan", [], m(26, 1, 6, 0.3, 2.1)),
  veg("carrot", "Shredded carrot", "root vegetable", "raw", "shred", "vegan", [], m(41, 0.9, 9.6, 0.2, 2.8)),
  veg("cabbage-red", "Red cabbage", "brassica", "raw", "shred", "vegan", [], m(31, 1.4, 7.4, 0.2, 2.1)),
  veg("romaine", "Romaine", "leafy green", "raw", "shred", "vegan", [], m(17, 1.2, 3.3, 0.3, 2.1)),
  veg("onion-pickled", "Pickled red onion", "allium", "pickled", "shred", "vegan", [], m(40, 1.1, 9.3, 0.1, 1.7)),
  veg("kimchi", "Kimchi", "fermented vegetable", "fermented", "shred", "omni", ["fish", "shellfish"], m(15, 1.1, 2.4, 0.5, 1.6)),
  veg("tomato-cherry", "Cherry tomato", "fruit", "raw", "round", "vegan", [], m(18, 0.9, 3.9, 0.2, 1.2)),
  veg("corn", "Corn", "grain vegetable", "charred", "round", "vegan", [], m(96, 3.4, 21, 1.5, 2.4)),
  veg("edamame", "Edamame", "legume", "steamed", "round", "vegan", ["soy"], m(121, 11.9, 8.9, 5.2, 5.2)),
  veg("broccoli", "Broccoli", "brassica", "roasted", "floret", "vegan", [], m(35, 2.4, 7.2, 0.4, 3.3)),
  veg("pico", "Pico de gallo", "fresh salsa", "raw", "chunk", "vegan", [], m(17, 0.7, 3.7, 0.2, 1.1)),
];
