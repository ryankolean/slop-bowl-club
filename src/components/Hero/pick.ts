// The landing hero builds "a random archetype" (spec, Goals 10). The draw is seeded, so the page
// seeds it from the load time: it changes between visits, and stays fixed under the visual
// harness's fixed clock.
import type { Archetype } from "../../contracts/domain.ts";
import { ARCHETYPES } from "../../data/index.ts";
import { mulberry32 } from "../../lib/rng.ts";

export function pickHeroArchetype(seed: number): Archetype {
  const i = Math.floor(mulberry32(seed)() * ARCHETYPES.length);
  const a = ARCHETYPES[i] ?? ARCHETYPES[0];
  if (!a) throw new Error("no archetypes");
  return a;
}
