// Contract C2: the permanent share-codec registry. Append-only: never reorder, remove or reuse
// a code. Retired items keep their entry and gain `retired: true` on the catalog item.
// tests/contract/registry.lock.json pins every entry.

export type RegistryEntry = {
  readonly code: number;
  readonly id: string;
  readonly kind: "ingredient" | "sauce";
};

export const REGISTRY: readonly RegistryEntry[] = [
  { code: 0, id: "rice-jasmine", kind: "ingredient" },
  { code: 1, id: "rice-brown", kind: "ingredient" },
  { code: 2, id: "rice-sushi", kind: "ingredient" },
  { code: 3, id: "potato-crispy", kind: "ingredient" },
  { code: 4, id: "sweet-potato", kind: "ingredient" },
  { code: 5, id: "quinoa", kind: "ingredient" },
  { code: 6, id: "noodle-rice", kind: "ingredient" },
  { code: 7, id: "couscous", kind: "ingredient" },
  { code: 8, id: "chicken-breast", kind: "ingredient" },
  { code: 9, id: "chicken-thigh", kind: "ingredient" },
  { code: 10, id: "turkey-ground", kind: "ingredient" },
  { code: 11, id: "beef-ground", kind: "ingredient" },
  { code: 12, id: "steak", kind: "ingredient" },
  { code: 13, id: "sausage-pork", kind: "ingredient" },
  { code: 14, id: "salmon", kind: "ingredient" },
  { code: 15, id: "shrimp", kind: "ingredient" },
  { code: 16, id: "tuna", kind: "ingredient" },
  { code: 17, id: "tofu", kind: "ingredient" },
  { code: 18, id: "tempeh", kind: "ingredient" },
  { code: 19, id: "seitan", kind: "ingredient" },
  { code: 20, id: "beans-black", kind: "ingredient" },
  { code: 21, id: "chickpeas", kind: "ingredient" },
  { code: 22, id: "lentils", kind: "ingredient" },
  { code: 23, id: "eggs", kind: "ingredient" },
  { code: 24, id: "paneer", kind: "ingredient" },
  { code: 25, id: "cucumber", kind: "ingredient" },
  { code: 26, id: "avocado", kind: "ingredient" },
  { code: 27, id: "snap-peas", kind: "ingredient" },
  { code: 28, id: "fajita-veg", kind: "ingredient" },
  { code: 29, id: "carrot", kind: "ingredient" },
  { code: 30, id: "cabbage-red", kind: "ingredient" },
  { code: 31, id: "romaine", kind: "ingredient" },
  { code: 32, id: "onion-pickled", kind: "ingredient" },
  { code: 33, id: "kimchi", kind: "ingredient" },
  { code: 34, id: "tomato-cherry", kind: "ingredient" },
  { code: 35, id: "corn", kind: "ingredient" },
  { code: 36, id: "edamame", kind: "ingredient" },
  { code: 37, id: "broccoli", kind: "ingredient" },
  { code: 38, id: "pico", kind: "ingredient" },
  { code: 39, id: "s-mayo", kind: "sauce" },
  { code: 40, id: "s-kewpie", kind: "sauce" },
  { code: 41, id: "s-yogurt", kind: "sauce" },
  { code: 42, id: "s-sour-cream", kind: "sauce" },
  { code: 43, id: "s-tahini", kind: "sauce" },
  { code: 44, id: "s-peanut-butter", kind: "sauce" },
  { code: 45, id: "s-olive-oil", kind: "sauce" },
  { code: 46, id: "s-soy", kind: "sauce" },
  { code: 47, id: "s-honey-base", kind: "sauce" },
  { code: 48, id: "s-salsa-verde", kind: "sauce" },
  { code: 49, id: "s-sriracha", kind: "sauce" },
  { code: 50, id: "s-gochujang", kind: "sauce" },
  { code: 51, id: "s-chipotle", kind: "sauce" },
  { code: 52, id: "s-chili-crisp", kind: "sauce" },
  { code: 53, id: "s-buffalo", kind: "sauce" },
  { code: 54, id: "s-chili-flakes", kind: "sauce" },
  { code: 55, id: "s-jalapeno", kind: "sauce" },
  { code: 56, id: "s-lime", kind: "sauce" },
  { code: 57, id: "s-lemon", kind: "sauce" },
  { code: 58, id: "s-rice-vinegar", kind: "sauce" },
  { code: 59, id: "s-cider-vinegar", kind: "sauce" },
  { code: 60, id: "s-pickle-brine", kind: "sauce" },
  { code: 61, id: "s-honey", kind: "sauce" },
  { code: 62, id: "s-brown-sugar", kind: "sauce" },
  { code: 63, id: "s-maple", kind: "sauce" },
  { code: 64, id: "s-orange-juice", kind: "sauce" },
  { code: 65, id: "s-ketchup", kind: "sauce" },
  { code: 66, id: "s-garlic", kind: "sauce" },
  { code: 67, id: "s-ginger", kind: "sauce" },
  { code: 68, id: "s-dill", kind: "sauce" },
  { code: 69, id: "s-cilantro", kind: "sauce" },
  { code: 70, id: "s-scallion", kind: "sauce" },
  { code: 71, id: "s-sesame-oil", kind: "sauce" },
  { code: 72, id: "s-cumin", kind: "sauce" },
  { code: 73, id: "s-paprika", kind: "sauce" },
  { code: 74, id: "s-mirin", kind: "sauce" },
  { code: 75, id: "s-onion-powder", kind: "sauce" },
  { code: 76, id: "s-cucumber", kind: "sauce" },
  { code: 77, id: "s-sesame-seeds", kind: "sauce" },
];

const codes = new Map(REGISTRY.map((r) => [r.id, r.code]));

// Catalog modules take their codes from here, so each code is written exactly once.
export function codeOf(id: string): number {
  const code = codes.get(id);
  if (code === undefined) throw new Error(`not in the registry: ${id}`);
  return code;
}
