// Slice: the slices start stacked at the middle of the serving and fan out in an arc to their places.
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

const START = 0.08;
const FAN = 0.4;
const STAGGER = 0.05;

export const slice: EntranceFn = (ctx) => {
  if (ctx.reduced) return remember(fadeIn(ctx.layer), { kind: "pick", ctx });
  const pieces = parts(ctx.layer, "piece");
  const tl = gsap.timeline();
  if (pieces.length) {
    const at = pieces.map((el, i) => placementOf(ctx, i, el));
    const cx = at.reduce((s, p) => s + p.x, 0) / at.length;
    const cy = at.reduce((s, p) => s + p.y, 0) / at.length;
    tl.from(
      pieces,
      {
        ...PIECE,
        x: cx,
        y: cy,
        rotation: "-=75",
        scale: 0.7,
        duration: FAN,
        ease: "back.out(1.3)",
        stagger: STAGGER,
      },
      START,
    );
  }
  showPieces(tl, pieces, START, STAGGER);
  const land = lastEnd(START, FAN, STAGGER, pieces.length);
  pileIn(tl, ctx.layer, land - 0.15);
  return remember(seal(tl, { land, settle: land + 0.1, end: land + 0.15 }), { kind: "pick", ctx });
};
