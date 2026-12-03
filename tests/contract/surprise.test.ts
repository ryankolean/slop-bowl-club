// Contract C4, surprise.ts (T16). Spec: Diet and allergens (Surprise me respects active
// filters) and C4: with probability 0.5 (rand() < 0.5) a fitting archetype, otherwise (or when
// none fits) a random valid bowl from the filtered catalog. Randomness is injected, so these
// tests drive it with their own seeded generator and check rules directly from C1 and C2.
import { describe, expect } from "vitest";
import type { Bowl, Filters, Slot } from "../../src/contracts/domain.ts";
import {
  DIET_RANK,
  MAX_SAUCE_COMPONENTS,
  SELECTION,
  SLOT_LIMITS,
} from "../../src/contracts/constants.ts";
import { ARCHETYPES, INGREDIENTS, SAUCE_COMPONENTS } from "../../src/data/index.ts";
import * as S from "../../src/lib/surprise.ts";
import { contractIt } from "./helpers.ts";

// A local copy of mulberry32 so these tests do not depend on rng.ts.
const seeded = (seed: number) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const constant = (x: number) => () => x;
const ingredient = new Map(INGREDIENTS.map((i) => [i.id, i]));
const component = new Map(SAUCE_COMPONENTS.map((c) => [c.id, c]));
const dietLimit = { all: 2, vegetarian: 1, vegan: 0 } as const;

// Every problem with the bowl under these filters; [] means valid and allowed.
function problems(bowl: Bowl, f: Filters): string[] {
  const out: string[] = [];
  const fits = (x: { id: string; diet: keyof typeof DIET_RANK; allergens: string[] }) => {
    if (DIET_RANK[x.diet] > dietLimit[f.diet]) out.push(`${x.id}: diet`);
    if (x.allergens.some((a) => (f.freeOf as string[]).includes(a))) out.push(`${x.id}: allergen`);
  };
  for (const step of ["base", "protein", "veg"] as const) {
    const picks = bowl[step];
    const { min, max } = SELECTION[step];
    if (picks.length < min || picks.length > max) out.push(`${step}: ${picks.length} picks`);
    if (new Set(picks.map((x) => x.id)).size !== picks.length) out.push(`${step}: duplicate`);
    for (const pick of picks) {
      const x = ingredient.get(pick.id);
      if (!x || x.step !== step || x.retired) out.push(`${step}: bad id ${pick.id}`);
      else fits(x);
    }
  }
  const { min, max } = SELECTION.sauce;
  if (bowl.sauces.length < min || bowl.sauces.length > max) out.push("sauce count");
  for (const sauce of bowl.sauces) {
    if (sauce.length > MAX_SAUCE_COMPONENTS) out.push("sauce too big");
    if (new Set(sauce).size !== sauce.length) out.push("sauce duplicate");
    const slots: Record<Slot, number> = { base: 0, heat: 0, acid: 0, sweet: 0, aromatic: 0 };
    for (const id of sauce) {
      const c = component.get(id);
      if (!c || c.retired) out.push(`sauce: bad id ${id}`);
      else {
        slots[c.slot] += 1;
        fits(c);
      }
    }
    for (const slot of Object.keys(slots) as Slot[]) {
      const n = slots[slot];
      if (n < SLOT_LIMITS[slot].min || n > SLOT_LIMITS[slot].max) out.push(`slot ${slot}: ${n}`);
    }
  }
  return out;
}

describe("C4 surpriseBowl", () => {
  contractIt(S, "returns a fitting archetype's bowl when rand() < 0.5", () => {
    const f: Filters = { diet: "all", freeOf: ["dairy"] };
    const { bowl, archetype } = S.surpriseBowl(f, constant(0.1));
    const a = ARCHETYPES.find((x) => x.slug === archetype);
    expect(a).toBeDefined();
    expect(bowl).toEqual(a?.bowl);
    // Chipotle-style, Mediterranean, Buffalo and Yogurt ranch carry dairy.
    expect(["chipotle-style", "mediterranean", "buffalo", "yogurt-ranch"]).not.toContain(archetype);
    expect(problems(bowl, f)).toEqual([]);
  });

  contractIt(
    S,
    "builds a random valid bowl from the filtered catalog when no archetype fits",
    () => {
      // No archetype is vegan (every one has an animal product or honey), so this always builds.
      const f: Filters = { diet: "vegan", freeOf: ["peanut", "soy"] };
      for (let seed = 1; seed <= 25; seed++) {
        const { bowl, archetype } = S.surpriseBowl(f, seeded(seed));
        expect(archetype, `seed ${seed}`).toBeNull();
        expect(problems(bowl, f), `seed ${seed}`).toEqual([]);
      }
    },
  );

  contractIt(S, "is deterministic for the same random sequence and always valid", () => {
    const f: Filters = { diet: "all", freeOf: [] };
    let archetypes = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const a = S.surpriseBowl(f, seeded(seed));
      expect(S.surpriseBowl(f, seeded(seed)), `seed ${seed}`).toEqual(a);
      expect(problems(a.bowl, f), `seed ${seed}`).toEqual([]);
      if (a.archetype !== null) {
        archetypes += 1;
        expect(a.bowl).toEqual(ARCHETYPES.find((x) => x.slug === a.archetype)?.bowl);
      }
    }
    // About half the draws are archetypes; both paths show up across 25 seeds.
    expect(archetypes).toBeGreaterThan(0);
    expect(archetypes).toBeLessThan(25);
  });
});
