// Contract C2: sauce presets. Catalog order is the matcher's final tie-break, so it is frozen.
// Components are full ids (s-kewpie, not kewpie). Presets are never stored in a share code.
import type { SaucePreset } from "../contracts/domain.ts";

export const PRESETS: readonly SaucePreset[] = [
  { id: "spicy-mayo", name: "Spicy mayo", components: ["s-kewpie", "s-sriracha", "s-lime"] },
  {
    id: "gochujang-mayo",
    name: "Gochujang mayo",
    components: ["s-mayo", "s-gochujang", "s-rice-vinegar", "s-sesame-oil", "s-garlic"],
  },
  {
    id: "yum-yum",
    name: "Yum yum",
    components: ["s-mayo", "s-ketchup", "s-rice-vinegar", "s-garlic", "s-paprika"],
  },
  {
    id: "chipotle-mayo",
    name: "Chipotle mayo",
    components: ["s-mayo", "s-chipotle", "s-lime", "s-garlic"],
  },
  { id: "garlic-aioli", name: "Garlic aioli", components: ["s-mayo", "s-lemon", "s-garlic"] },
  {
    id: "chipotle-crema",
    name: "Chipotle crema",
    components: ["s-sour-cream", "s-chipotle", "s-lime", "s-honey", "s-garlic", "s-cumin"],
  },
  {
    id: "tzatziki",
    name: "Tzatziki",
    components: ["s-yogurt", "s-lemon", "s-garlic", "s-dill", "s-cucumber"],
  },
  {
    id: "yogurt-ranch",
    name: "Yogurt ranch",
    components: ["s-yogurt", "s-pickle-brine", "s-dill", "s-garlic", "s-onion-powder"],
  },
  {
    id: "buffalo-ranch",
    name: "Buffalo ranch",
    components: ["s-yogurt", "s-buffalo", "s-dill", "s-garlic", "s-onion-powder"],
  },
  { id: "lemon-tahini", name: "Lemon tahini", components: ["s-tahini", "s-lemon", "s-garlic"] },
  {
    id: "peanut-sauce",
    name: "Peanut sauce",
    components: ["s-peanut-butter", "s-sriracha", "s-lime", "s-honey", "s-ginger", "s-garlic"],
  },
  {
    id: "teriyaki",
    name: "Teriyaki",
    components: ["s-soy", "s-honey", "s-mirin", "s-ginger", "s-garlic"],
  },
  {
    id: "gochujang-glaze",
    name: "Gochujang glaze",
    components: ["s-soy", "s-gochujang", "s-rice-vinegar", "s-honey", "s-sesame-oil", "s-garlic"],
  },
  {
    id: "honey-garlic",
    name: "Honey garlic",
    components: ["s-soy", "s-honey", "s-rice-vinegar", "s-garlic"],
  },
  {
    id: "sesame-ginger",
    name: "Sesame ginger",
    components: ["s-soy", "s-rice-vinegar", "s-honey", "s-sesame-oil", "s-ginger"],
  },
  {
    id: "orange-glaze",
    name: "Orange glaze",
    components: ["s-soy", "s-orange-juice", "s-rice-vinegar", "s-ginger"],
  },
  {
    id: "hot-honey",
    name: "Hot honey",
    components: ["s-honey-base", "s-chili-flakes", "s-cider-vinegar"],
  },
  {
    id: "chili-crisp-lime",
    name: "Chili crisp lime",
    components: ["s-soy", "s-chili-crisp", "s-lime"],
  },
  {
    id: "cilantro-lime",
    name: "Cilantro lime",
    components: ["s-olive-oil", "s-lime", "s-honey", "s-cilantro", "s-garlic"],
  },
  {
    id: "salsa-verde",
    name: "Salsa verde",
    components: ["s-salsa-verde", "s-lime", "s-cilantro"],
  },
];

const byId = new Map(PRESETS.map((p) => [p.id, p]));

// Archetypes take their sauces from here so a recipe is written once.
export function presetComponents(id: string): string[] {
  const preset = byId.get(id);
  if (!preset) throw new Error(`unknown preset: ${id}`);
  return [...preset.components];
}
