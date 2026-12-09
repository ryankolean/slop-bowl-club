// What the bowl draws, as plain data: one entry per floor half and per topping spot, in C6 order
// (bases on the floor; proteins first, then veggies, each in pick order, clockwise from the top
// right of the ring).
import { floorLayout, getArt, placePortion, spotLayout } from "../../art/placement.ts";
import type { FloorHalf, ManifestEntry, Spot } from "../../art/types.ts";
import type { Bowl, Form, Pick, Portion, Step } from "../../contracts/domain.ts";
import { ingredientById } from "../../data/index.ts";

export type PickKey = `${Step}:${string}`;

type ItemBase = {
  key: PickKey;
  step: Step;
  id: string;
  name: string;
  portion: Portion;
  form: Form;
  art: ManifestEntry;
  /** Index of the pick inside its step, for the live grams. */
  stepIndex: number;
};

export type FloorItem = ItemBase & { kind: "floor"; index: number; half: FloorHalf };
/** `spot` is the placed portion: the ring spot plus its seeded jitter. */
export type SpotItem = ItemBase & { kind: "spot"; index: number; spot: Spot };
export type BowlItem = FloorItem | SpotItem;

export function pickKey(step: Step, id: string): PickKey {
  return `${step}:${id}`;
}

function base(step: Step, pick: Pick, stepIndex: number): ItemBase {
  const ing = ingredientById(pick.id);
  return {
    key: pickKey(step, pick.id),
    step,
    id: pick.id,
    name: ing?.name ?? pick.id,
    portion: pick.portion,
    form: ing?.form ?? "chunk",
    art: getArt(pick.id),
    stepIndex,
  };
}

export function floorItems(bowl: Bowl): FloorItem[] {
  const picks = bowl.base.slice(0, 2);
  if (!picks.length) return [];
  const halves = floorLayout(picks.length === 1 ? 1 : 2);
  return picks.flatMap((pick, index) => {
    const half = halves[index]?.half;
    if (!half) return [];
    return [{ ...base("base", pick, index), kind: "floor" as const, index, half }];
  });
}

export function spotItems(bowl: Bowl): SpotItem[] {
  const picks = [
    ...bowl.protein.map((p, i) => ({ step: "protein" as const, pick: p, i })),
    ...bowl.veg.map((p, i) => ({ step: "veg" as const, pick: p, i })),
  ].slice(0, 6);
  const layout = spotLayout(picks.length);
  return picks.flatMap(({ step, pick, i }, index) => {
    const at = layout[index];
    if (!at) return [];
    const spot = placePortion({ itemId: pick.id, spot: at });
    return [{ ...base(step, pick, i), kind: "spot" as const, index, spot }];
  });
}
