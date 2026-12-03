// Contract C4 golden file: an independent calculation of every archetype's derived values,
// written straight from the spec's formulas. It reads the catalog (src/data) and the C1
// constants but never imports src/lib, so the implementation is checked against a second,
// separate computation. Run: node scripts/contract/golden.mjs [--check]
// Names start empty: T16 fills them in a contract-change PR (docs/factory/contracts.md, C4),
// and regenerating keeps whatever names the file already holds.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { format, resolveConfig } from "prettier";
import {
  ALLERGENS,
  CATEGORY_GRAMS,
  DIET_RANK,
  PORTION_MULT,
} from "../../src/contracts/constants.ts";
import { ARCHETYPES, INGREDIENTS, PRESETS, SAUCE_COMPONENTS } from "../../src/data/index.ts";

const OUT = fileURLToPath(new URL("../../tests/contract/golden-archetypes.json", import.meta.url));
const STEPS = /** @type {const} */ (["base", "protein", "veg"]);
const MACRO_KEYS = /** @type {const} */ (["kcal", "protein", "carbs", "fat", "fiber"]);
const PORTION_BITS = { light: 0, regular: 1, extra: 2 };
const CODEC_VERSION = 1;

// Names are T16's to fill in this file; regenerating keeps them.
const previous = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")).archetypes : [];
const keptName = new Map(previous.map((a) => [a.slug, a.name]));

const ingredient = new Map(INGREDIENTS.map((i) => [i.id, i]));
const component = new Map(SAUCE_COMPONENTS.map((c) => [c.id, c]));

/** @param {Map<string, any>} map @param {string} id */
function need(map, id) {
  const x = map.get(id);
  if (!x) throw new Error(`unknown id ${id}`);
  return x;
}

// Portions and grams: the category total is split equally, then scaled by the portion
// multiplier, then Math.round (0.5 rounds up).
/** @param {{ id: string, portion: "light" | "regular" | "extra" }[]} picks @param {number} total */
function stepGrams(picks, total) {
  return picks.map((p) => Math.round((total / picks.length) * PORTION_MULT[p.portion]));
}

// Macros come from the rounded per-pick grams (what the recipe shows) and from each sauce
// scaled linearly so its components total 40 g. Unrounded here; rounded once at the end.
function bowlMacros(bowl, grams) {
  const sum = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  for (const step of STEPS) {
    bowl[step].forEach((p, i) => {
      const per100g = need(ingredient, p.id).per100g;
      for (const k of MACRO_KEYS) sum[k] += (per100g[k] * grams[step][i]) / 100;
    });
  }
  for (const sauce of bowl.sauces) {
    const parts = sauce.map((id) => need(component, id));
    const scale = CATEGORY_GRAMS.sauce / parts.reduce((g, c) => g + c.grams, 0);
    for (const c of parts) for (const k of MACRO_KEYS) sum[k] += c.macros[k] * scale;
  }
  return sum;
}

const roundMacros = (m) => ({
  kcal: Math.round(m.kcal),
  protein: Math.round(m.protein),
  carbs: Math.round(m.carbs),
  fat: Math.round(m.fat),
  fiber: Math.round(m.fiber * 10) / 10,
});

// Sauce station: all preset components present with at most 1 extra; tie-break most matched,
// then fewest extras, then catalog order.
function presetName(sauce) {
  let best = null;
  PRESETS.forEach((p, order) => {
    if (!p.components.every((c) => sauce.includes(c))) return;
    const extras = sauce.filter((c) => !p.components.includes(c)).length;
    if (extras > 1) return;
    const cand = { p, matched: p.components.length, extras, order };
    if (
      !best ||
      cand.matched > best.matched ||
      (cand.matched === best.matched && cand.extras < best.extras)
    ) {
      best = cand;
    }
  });
  if (!best) throw new Error(`archetype sauce matches no preset: ${sauce.join(",")}`);
  return best.p.name;
}

// C3 wire format, MSB first, zero-padded to a byte, base64url without padding.
function encode(bowl) {
  const bits = [];
  const put = (value, width) => {
    for (let b = width - 1; b >= 0; b--) bits.push((value >> b) & 1);
  };
  put(CODEC_VERSION, 8);
  for (const step of STEPS) {
    put(bowl[step].length, 4);
    for (const p of bowl[step]) {
      put(need(ingredient, p.id).code, 8);
      put(PORTION_BITS[p.portion], 2);
    }
  }
  put(bowl.sauces.length, 4);
  for (const sauce of bowl.sauces) {
    put(sauce.length, 4);
    const codes = sauce.map((id) => need(component, id).code).sort((a, b) => a - b);
    for (const code of codes) put(code, 8);
  }
  while (bits.length % 8) bits.push(0);
  const bytes = [];
  for (let i = 0; i < bits.length; i += 8) {
    bytes.push(bits.slice(i, i + 8).reduce((v, b) => (v << 1) | b, 0));
  }
  return Buffer.from(bytes).toString("base64url");
}

function derive(archetype) {
  const { bowl } = archetype;
  const picks = STEPS.flatMap((s) => bowl[s].map((p) => need(ingredient, p.id)));
  const parts = bowl.sauces.flat().map((id) => need(component, id));
  const all = [...picks, ...parts];

  const rank = Math.max(...all.map((x) => DIET_RANK[x.diet]));
  const diet = Object.keys(DIET_RANK).find((d) => DIET_RANK[d] === rank);
  const present = new Set(all.flatMap((x) => x.allergens));
  const allergens = ALLERGENS.filter((a) => present.has(a));
  const mask = ALLERGENS.reduce((m, a, i) => (present.has(a) ? m | (1 << i) : m), 0);
  const grams = Object.fromEntries(STEPS.map((s) => [s, stepGrams(bowl[s], CATEGORY_GRAMS[s])]));
  const macros = roundMacros(bowlMacros(bowl, grams));

  return {
    slug: archetype.slug,
    code: encode(bowl),
    name: keptName.get(archetype.slug) ?? "",
    diet,
    allergens,
    mask,
    family: need(ingredient, bowl.protein[0].id).family,
    macros,
    grams,
    sauces: bowl.sauces.map(presetName),
  };
}

const golden = { archetypes: ARCHETYPES.map(derive) };
// Formatted as the repo's prettier would, so `npm run format` never makes the file look stale.
const options = { ...(await resolveConfig(OUT)), parser: "json", filepath: OUT };
const text = await format(JSON.stringify(golden), options);

if (process.argv.includes("--check")) {
  if (!existsSync(OUT) || readFileSync(OUT, "utf8") !== text) {
    console.error("golden-archetypes.json is stale: run node scripts/contract/golden.mjs");
    process.exit(1);
  }
  console.log("golden-archetypes.json is up to date");
} else {
  writeFileSync(OUT, text);
  for (const a of golden.archetypes) console.log(`${a.slug.padEnd(16)} ${a.macros.kcal} kcal`);
}
