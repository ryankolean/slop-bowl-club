// Contract C1 (docs/factory/contracts.md). The first block is the spec's Data model, verbatim.

export type Allergen =
  "peanut" | "treenut" | "sesame" | "soy" | "gluten" | "dairy" | "egg" | "fish" | "shellfish";
export type Diet = "vegan" | "vegetarian" | "omni";
export type Macros = { kcal: number; protein: number; carbs: number; fat: number; fiber: number };
export type Form = "grain" | "chunk" | "slice" | "shred" | "round" | "floret";
export type ProteinFamily =
  "poultry" | "beef" | "pork" | "seafood" | "soy-seitan" | "beans-legumes" | "eggs-dairy";
export type FoodType =
  | "grain"
  | "tuber"
  | "noodle"
  | "poultry"
  | "red meat"
  | "pork"
  | "fish"
  | "shellfish"
  | "soy"
  | "wheat gluten"
  | "legume"
  | "legume pod"
  | "egg"
  | "cheese"
  | "vegetable"
  | "root vegetable"
  | "brassica"
  | "leafy green"
  | "allium"
  | "fruit"
  | "grain vegetable"
  | "fermented vegetable"
  | "fresh salsa";

export type Ingredient = {
  id: string; // stable string key for UI and tests, e.g. "rice-jas"
  code: number; // permanent numeric id used by the share codec
  name: string;
  step: "base" | "protein" | "veg";
  diet: Diet;
  allergens: Allergen[];
  family?: ProteinFamily; // protein step only
  foodType: FoodType;
  prep: string; // how it is served: "steamed", "roasted", "raw (poke)", ...
  form: Form;
  // art comes from the generated manifest (src/art/manifest.ts), keyed by id
  per100g: Macros;
  grocerySection: "produce" | "protein" | "pantry";
  retired?: boolean;
};

export type SauceComponent = {
  id: string;
  code: number;
  name: string;
  slot: "base" | "heat" | "acid" | "sweet" | "aromatic";
  style?: "drizzle" | "dollop"; // required when slot === "base"
  color: string;
  colorWeight: number; // influence on the mixed color
  amount: number; // default amount, e.g. 0.25
  unit: "tsp" | "tbsp" | "cup" | "clove" | "piece";
  grams: number; // weight of the default amount
  macros: Macros; // for the default amount
  diet: Diet;
  allergens: Allergen[];
  grocerySection: "produce" | "protein" | "pantry";
  retired?: boolean;
};

export type SaucePreset = { id: string; name: string; components: string[] }; // component ids

export type Img = { src: string; src1x?: string; w: number; h: number }; // WebP, 2x; src1x for list rows
export type ArtEntry = {
  id: string; // ingredient or sauce component id
  hero: Img; // card art on a clear ground: a portion, a filled ramekin or a small filled bowl
  portion?: Img; // toppings only: the one arranged portion cutout set in its bowl spot
  base?: Img; // bases only: the food surface alone, without a bowl
  dominant: string; // average color, used for the loading placeholder
  credit: {
    kind: "stock" | "generated";
    source: string;
    author?: string;
    license: string;
    prompt?: string;
  };
};

export type Portion = "light" | "regular" | "extra";
export type Pick = { id: string; portion: Portion };
export type Sauce = string[]; // component ids
export type Bowl = { base: Pick[]; protein: Pick[]; veg: Pick[]; sauces: Sauce[] };

// C1 additions.

export type Step = "base" | "protein" | "veg";
export type BuilderStep = Step | "sauce";
export type Slot = SauceComponent["slot"];
export type Unit = SauceComponent["unit"];
export type GrocerySection = "produce" | "protein" | "pantry";
export type Archetype = { slug: string; name: string; blurb: string; bowl: Bowl };
export type Filters = { diet: "all" | "vegan" | "vegetarian"; freeOf: Allergen[] };
export type DerivedBowl = {
  name: string;
  diet: Diet;
  allergens: Allergen[];
  allergenMask: number;
  family: ProteinFamily;
  macros: Macros; // one bowl, unrounded
  grams: Record<Step, number[]>; // per pick, in pick order, rounded
  sauces: { name: string; presetId: string | null; color: string; style: "drizzle" | "dollop" }[];
};

// Stored value shapes.
export type SavedBowl = { code: string; name: string; savedAt: number }; // My bowls entry
export type SoundName =
  "plop" | "thud" | "rustle" | "squelch" | "drizzle" | "pop" | "stamp" | "slam" | "error";
// sbc:v1:myBowls -> SavedBowl[] (newest first); sbc:v1:filters -> Filters; sbc:v1:sound -> boolean (true = sound and haptics on; default true)
// sbc:v1:uploaded -> string[] of imageKey(ver, code), so an ART_VERSION bump re-uploads
// sbc:v1:anonId -> string (UUID); sbc:v1:shortcuts -> boolean; sbc:v1:installSnoozeUntil -> number (ms)
// session sbc:v1:draft -> Bowl
