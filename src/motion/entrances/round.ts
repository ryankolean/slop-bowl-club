// Round: pieces roll in from the rim side of their spot, turning as far as they travel, and settle.
import { BOWL } from "../../art/types.ts";
import { gsap } from "../gsap.ts";
import type { EntranceFn } from "../types.ts";
import {
  PIECE,
  fadeIn,
  lastEnd,
  parts,
  pileIn,
  placementOf,
  remember,
  seal,
  showPieces,
} from "./shared.ts";

const ROLL = 0.5;
const STAGGER = 0.04;
// How far out each piece starts, and the radius it rolls on, in viewBox units.
const TRAVEL = 120;
const ROLL_RADIUS = 22;
const DEG = 180 / Math.PI;

export const round: EntranceFn = (ctx) => {
  if (ctx.reduced) return remember(fadeIn(ctx.layer), { kind: "pick", ctx });
  const pieces = parts(ctx.layer, "piece");
  const tl = gsap.timeline();
  if (pieces.length) {
    const from = pieces.map((el, i) => {
      const p = placementOf(ctx, i, el);
      const dx = p.x - BOWL.cx;
      const dy = p.y - BOWL.cy;
      const len = Math.hypot(dx, dy) || 1;
      return { x: p.x + (dx / len) * TRAVEL, y: p.y + (dy / len) * TRAVEL, rot: p.rot };
    });
    const spin = (TRAVEL / ROLL_RADIUS) * DEG;
    tl.from(
      pieces,
      {
        ...PIECE,
        x: (i: number) => from[i]?.x ?? 0,
        y: (i: number) => from[i]?.y ?? 0,
        rotation: (i: number) => (from[i]?.rot ?? 0) + spin,
        duration: ROLL,
        ease: "back.out(1.2)",
        stagger: STAGGER,
      },
      0,
    );
  }
  showPieces(tl, pieces, 0, STAGGER);
  const land = pieces.length ? lastEnd(0, ROLL, STAGGER, pieces.length) - 0.12 : 0.2;
  pileIn(tl, ctx.layer, land - 0.15);
  return remember(seal(tl, { land, settle: land + 0.12, end: land + 0.2 }), { kind: "pick", ctx });
};
