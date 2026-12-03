// What the bowl draws, as plain data: one entry per floor half and per wedge, in C6 order (bases on
// the floor; proteins first, then veggies, each in pick order, clockwise from 12 o'clock).
import { floorLayout, getArt, placePieces, wedgeLayout } from "../../art/placement.ts";
import type { FloorHalf, ManifestEntry, PiecePlacement, Wedge } from "../../art/types.ts";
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
  placements: PiecePlacement[];
};

export type FloorItem = ItemBase & { kind: "floor"; index: number; half: FloorHalf };
export type WedgeItem = ItemBase & { kind: "wedge"; index: number; wedge: Wedge };
export type BowlItem = FloorItem | WedgeItem;

const FLOOR_AREA = { full: "floor-full", left: "floor-left", right: "floor-right" } as const;

export function pickKey(step: Step, id: string): PickKey {
  return `${step}:${id}`;
}

function base(step: Step, pick: Pick, stepIndex: number): Omit<ItemBase, "placements"> {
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

function frames(art: ManifestEntry): number {
  return art.pieces?.frames.length ?? 0;
}

export function floorItems(bowl: Bowl): FloorItem[] {
  const picks = bowl.base.slice(0, 2);
  if (!picks.length) return [];
  const halves = floorLayout(picks.length === 1 ? 1 : 2);
  return picks.flatMap((pick, index) => {
    const half = halves[index]?.half;
    if (!half) return [];
    const b = base("base", pick, index);
    return [
      {
        ...b,
        kind: "floor" as const,
        index,
        half,
        placements: placePieces({
          itemId: pick.id,
          areaIndex: index,
          area: FLOOR_AREA[half],
          form: b.form,
          portion: pick.portion,
          frames: frames(b.art),
        }),
      },
    ];
  });
}

export function wedgeItems(bowl: Bowl): WedgeItem[] {
  const picks = [
    ...bowl.protein.map((p, i) => ({ step: "protein" as const, pick: p, i })),
    ...bowl.veg.map((p, i) => ({ step: "veg" as const, pick: p, i })),
  ].slice(0, 6);
  const layout = wedgeLayout(picks.length);
  return picks.flatMap(({ step, pick, i }, index) => {
    const wedge = layout[index];
    if (!wedge) return [];
    const b = base(step, pick, i);
    return [
      {
        ...b,
        kind: "wedge" as const,
        index,
        wedge,
        placements: placePieces({
          itemId: pick.id,
          areaIndex: index,
          area: wedge,
          form: b.form,
          portion: pick.portion,
          frames: frames(b.art),
        }),
      },
    ];
  });
}
