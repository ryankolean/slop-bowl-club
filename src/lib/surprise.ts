// Contract C4 (docs/factory/contracts.md). Spec: Diet and allergens (Surprise me respects active
// filters). Randomness is injected, so the same draws always give the same bowl.
import type {
  Bowl,
  Filters,
  Ingredient,
  Pick,
  Sauce,
  SauceComponent,
  Slot,
  Step,
} from "../contracts/domain.ts";
import { SELECTION, SLOT_LIMITS } from "../contracts/constants.ts";
import {
  ARCHETYPES,
  componentById,
  INGREDIENTS,
  PRESETS,
  SAUCE_COMPONENTS,
} from "../data/index.ts";
import { itemAllowed, presetAllowed } from "./filters.ts";

type Rand = () => number;

const SLOTS = Object.keys(SLOT_LIMITS) as Slot[];
const STEPS: readonly Step[] = ["base", "protein", "veg"];

const int = (rand: Rand, min: number, max: number): number =>
  min + Math.floor(rand() * (max - min + 1));

// `n` distinct items in draw order (a partial Fisher-Yates over a copy).
function sample<T>(items: readonly T[], n: number, rand: Rand): T[] {
  const pool = [...items];
  const out: T[] = [];
  for (let i = 0; i < n && pool.length > 0; i++) {
    const [x] = pool.splice(Math.floor(rand() * pool.length), 1);
    if (x !== undefined) out.push(x);
  }
  return out;
}

const usable = (x: Ingredient | SauceComponent, f: Filters): boolean =>
  !x.retired && itemAllowed(x, f);

function fits(bowl: Bowl, f: Filters): boolean {
  const ids = new Set([...bowl.base, ...bowl.protein, ...bowl.veg].map((p) => p.id));
  const parts = new Set(bowl.sauces.flat());
  return (
    INGREDIENTS.filter((i) => ids.has(i.id)).every((i) => usable(i, f)) &&
    SAUCE_COMPONENTS.filter((c) => parts.has(c.id)).every((c) => usable(c, f))
  );
}

const copy = (bowl: Bowl): Bowl => ({
  base: bowl.base.map((p) => ({ ...p })),
  protein: bowl.protein.map((p) => ({ ...p })),
  veg: bowl.veg.map((p) => ({ ...p })),
  sauces: bowl.sauces.map((s) => [...s]),
});

// A sauce from the allowed components, within every slot's limits (at most 9 components).
function componentSauce(f: Filters, rand: Rand): Sauce {
  const sauce: Sauce = [];
  for (const slot of SLOTS) {
    const options = SAUCE_COMPONENTS.filter((c) => c.slot === slot && usable(c, f));
    const { min, max } = SLOT_LIMITS[slot];
    const n = int(rand, min, Math.min(max, options.length));
    if (n < min) throw new Error(`Surprise me: no ${slot} sauce component fits the filters`);
    sauce.push(...sample(options, n, rand).map((c) => c.id));
  }
  return sauce;
}

function randomBowl(f: Filters, rand: Rand): Bowl {
  const picks = {} as Record<Step, Pick[]>;
  for (const step of STEPS) {
    const options = INGREDIENTS.filter((i) => i.step === step && usable(i, f));
    const { min, max } = SELECTION[step];
    if (options.length < min) throw new Error(`Surprise me: no ${step} fits the filters`);
    const n = int(rand, min, Math.min(max, options.length));
    picks[step] = sample(options, n, rand).map((i) => ({ id: i.id, portion: "regular" }));
  }
  // Allowed presets taste like real sauces, so they come first; custom sauces only when none fit.
  const presets = PRESETS.filter(
    (p) => presetAllowed(p, f) && p.components.every((id) => !componentById(id)?.retired),
  );
  const count = int(rand, SELECTION.sauce.min, SELECTION.sauce.max);
  const sauces =
    presets.length > 0
      ? sample(presets, Math.min(count, presets.length), rand).map((p) => [...p.components])
      : Array.from({ length: count }, () => componentSauce(f, rand));
  return { ...picks, sauces };
}

// With probability 0.5 (rand() < 0.5) a fitting archetype, otherwise (or when none fits) a
// random valid bowl from the filtered catalog. The bowl is a fresh copy the caller may keep.
export function surpriseBowl(f: Filters, rand: Rand): { bowl: Bowl; archetype: string | null } {
  if (rand() < 0.5) {
    const fitting = ARCHETYPES.filter((a) => fits(a.bowl, f));
    const a = fitting[Math.floor(rand() * fitting.length)];
    if (a) return { bowl: copy(a.bowl), archetype: a.slug };
  }
  return { bowl: randomBowl(f, rand), archetype: null };
}
