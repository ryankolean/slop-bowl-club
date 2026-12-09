// Spot reflow (spec, Bowl composition; brand guide section 6, Reflow): when a topping is added or
// removed, each topping that stays glides from its old spot to its new one, turning to its new
// angle and growing or shrinking to its new size. Both ends come from the pure C6 layout, so
// nothing reads the DOM and setup stays at a few milliseconds on throttled phones.
import type { PickKey, SpotItem } from "./items.ts";

export type ReflowMove = {
  key: PickKey;
  from: { x: number; y: number };
  to: { x: number; y: number };
  /** Degrees to turn the pose from (old angle relative to the new one), ending at 0 offset. */
  fromRot: number;
  toRot: number;
  /** The pose's scale to start from, as a share of its new size; it ends at 1. */
  fromSize: number;
};

/** The moves for toppings in both layouts whose spot changed; new and removed ones are left out. */
export function reflowPlan(prev: readonly SpotItem[], next: readonly SpotItem[]): ReflowMove[] {
  const before = new Map(prev.map((w) => [w.key, w]));
  const moves: ReflowMove[] = [];
  for (const w of next) {
    const old = before.get(w.key);
    if (!old) continue;
    const a = old.spot;
    const b = w.spot;
    if (a.x === b.x && a.y === b.y && a.rot === b.rot && a.size === b.size) continue;
    // The short way round, so a portion never spins most of a turn.
    let delta = a.rot - b.rot;
    delta = ((((delta + 180) % 360) + 360) % 360) - 180;
    moves.push({
      key: w.key,
      from: { x: a.x, y: a.y },
      to: { x: b.x, y: b.y },
      fromRot: b.rot + delta,
      toRot: b.rot,
      fromSize: a.size / b.size,
    });
  }
  return moves;
}
