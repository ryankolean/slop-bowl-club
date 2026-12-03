// Contract C4 (docs/factory/contracts.md). Spec: Reveal, the generated bowl name.
import type { Bowl } from "../contracts/domain.ts";
import { componentById } from "../data/index.ts";
import { COMPONENT_WORDS, NOUNS, PRESET_WORDS, PROTEIN_WORDS } from "../data/names.ts";
import { encode } from "./codec.ts";
import { matchPreset } from "./matcher.ts";
import { mulberry32, seedFrom } from "./rng.ts";

// Adjectives keyed to the bowl's dominant flavors (spec: Reveal), in a fixed order so the draw
// is stable: sauce 1's character (its preset word, or every component of a custom sauce), the
// heat and sweetness of every sauce, then the first protein. Garnish-level aromatics and acids
// of a preset stay out, so a hot honey bowl reads "Hot-Honey", not "Tangy".
function candidates(bowl: Bowl): string[] {
  const words: (string | undefined)[] = [];
  const first = bowl.sauces[0] ?? [];
  const preset = matchPreset(first);
  if (preset) words.push(PRESET_WORDS[preset.id]);
  // Sorted ids, so the order of components inside a sauce never changes the list.
  else for (const id of [...first].sort()) words.push(COMPONENT_WORDS[id]);
  const all = bowl.sauces.flatMap((s) => [...s].sort()).map((id) => componentById(id));
  for (const slot of ["heat", "sweet"] as const) {
    for (const c of all) if (c?.slot === slot) words.push(COMPONENT_WORDS[c.id]);
  }
  words.push(PROTEIN_WORDS[bowl.protein[0]?.id ?? ""]);
  return [...new Set(words.filter((w): w is string => w !== undefined))];
}

// `[The ]<Adjective> <Noun>`, seeded from the share code (encode throws CodecError on an invalid
// bowl), so a shared link always shows the same name.
export function bowlName(bowl: Bowl): string {
  const rand = mulberry32(seedFrom(encode(bowl), "name"));
  const pool = candidates(bowl);
  // A valid bowl always has a named protein, so the fallbacks only keep the types honest.
  const adjective = pool[Math.floor(rand() * pool.length)] ?? "Hearty";
  const noun = NOUNS[Math.floor(rand() * NOUNS.length)] ?? "Slop";
  return `${rand() < 0.5 ? "The " : ""}${adjective} ${noun}`;
}
