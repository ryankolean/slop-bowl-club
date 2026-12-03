// Contract C4 (docs/factory/contracts.md). Spec: Sauce station, Name recognition.
import type { Sauce, SauceComponent, SaucePreset } from "../contracts/domain.ts";
import { PRESETS, SAUCE_COMPONENTS } from "../data/index.ts";

// Catalog position of each component: the stable order that makes every result independent of
// the sauce's component order (the codec sorts components by code).
const position = new Map(SAUCE_COMPONENTS.map((c, i) => [c.id, i]));

// Short kitchen words for names that read badly inside "<flavor> <base> sauce". Peanut butter
// keeps its full name so a lone peanut butter sauce cannot collide with the "Peanut sauce" preset.
const SHORT: Readonly<Record<string, string>> = {
  "s-yogurt": "yogurt",
  "s-kewpie": "Kewpie",
  "s-soy": "soy",
  "s-chipotle": "chipotle",
  "s-buffalo": "buffalo",
  "s-chili-flakes": "chili flake",
  "s-cider-vinegar": "cider vinegar",
  "s-orange-juice": "orange",
  "s-maple": "maple",
  "s-cucumber": "cucumber",
  "s-paprika": "paprika",
  "s-onion-powder": "onion",
  "s-sesame-seeds": "sesame seed",
};

// The sauce as a set of known components in catalog order: duplicates and unknown ids drop out.
function parts(sauce: Sauce): SauceComponent[] {
  return [...new Set(sauce)]
    .filter((id) => position.has(id))
    .sort((a, b) => (position.get(a) ?? 0) - (position.get(b) ?? 0))
    .map((id) => SAUCE_COMPONENTS[position.get(id) ?? 0] as SauceComponent);
}

export function matchPreset(sauce: Sauce): SaucePreset | null {
  const have = new Set(parts(sauce).map((c) => c.id));
  let best: SaucePreset | null = null;
  let bestMatched = -1;
  let bestExtras = Infinity;
  // Catalog order is the last tie-break, so a later preset wins only when strictly better.
  for (const preset of PRESETS) {
    if (!preset.components.every((id) => have.has(id))) continue;
    const matched = preset.components.length;
    const extras = have.size - matched;
    if (extras > 1) continue;
    if (matched > bestMatched || (matched === bestMatched && extras < bestExtras)) {
      best = preset;
      bestMatched = matched;
      bestExtras = extras;
    }
  }
  return best;
}

function word(c: SauceComponent): string {
  return SHORT[c.id] ?? c.name.toLowerCase();
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function sauceName(sauce: Sauce): string {
  const preset = matchPreset(sauce);
  if (preset) return preset.name;
  const all = parts(sauce);
  const base = all.find((c) => c.slot === "base");
  // Dominant flavors: most default grams (a sauce scales as a whole, so these are its
  // proportions), ties by catalog order since `all` is already in that order.
  const flavors = all
    .filter((c) => c !== base)
    .sort((a, b) => b.grams - a.grams)
    .slice(0, 2)
    .map(word);
  const words = [flavors.join("-"), base ? word(base) : ""].filter((w) => w !== "");
  if (words.length === 0) return "Mystery sauce";
  return `${capitalize(words.join(" "))} sauce`;
}
