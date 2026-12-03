// Wedge reflow without Flip (T19 spike, adjustment 1): when a wedge is added or removed, each wedge
// that stays turns its pile from the old mid-angle to the new one around the bowl center, and each
// piece moves from its old placement to its new one. Both ends come from the pure C6 layout, so
// nothing reads the DOM and setup stays at a few milliseconds on throttled phones.
import type { PiecePlacement } from "../../art/types.ts";
import type { PickKey, WedgeItem } from "./items.ts";

export type ReflowMove = {
  key: PickKey;
  /** Degrees to turn the pile from (old mid-angle minus new), ending at 0. */
  pileFromDeg: number;
  /** Old and new placement per piece, paired by index. */
  pieces: { from: PiecePlacement; to: PiecePlacement }[];
};

const DEG = 180 / Math.PI;

function mid(w: WedgeItem): number {
  return (w.wedge.start + w.wedge.end) / 2;
}

/** The moves for wedges in both layouts whose wedge changed; new and removed wedges are left out. */
export function reflowPlan(prev: readonly WedgeItem[], next: readonly WedgeItem[]): ReflowMove[] {
  const before = new Map(prev.map((w) => [w.key, w]));
  const moves: ReflowMove[] = [];
  for (const w of next) {
    const old = before.get(w.key);
    if (!old) continue;
    const same = old.wedge.start === w.wedge.start && old.wedge.end === w.wedge.end;
    if (same) continue;
    // The short way round, so a wedge never spins most of a turn.
    let delta = (mid(old) - mid(w)) * DEG;
    delta = ((((delta + 180) % 360) + 360) % 360) - 180;
    const n = Math.min(old.placements.length, w.placements.length);
    moves.push({
      key: w.key,
      pileFromDeg: delta,
      pieces: Array.from({ length: n }, (_, i) => ({
        from: old.placements[i] as PiecePlacement,
        to: w.placements[i] as PiecePlacement,
      })),
    });
  }
  return moves;
}
