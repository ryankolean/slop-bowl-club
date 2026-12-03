// Floret: each piece pops in with an overshoot scale.
import { gsap } from "../gsap.ts";
import type { EntranceFn } from "../types.ts";
import { PIECE, fadeIn, lastEnd, parts, pileIn, remember, seal } from "./shared.ts";

const START = 0.05;
const POP = 0.35;
const STAGGER = 0.035;

export const floret: EntranceFn = (ctx) => {
  if (ctx.reduced) return remember(fadeIn(ctx.layer), { kind: "pick", ctx });
  const pieces = parts(ctx.layer, "piece");
  const tl = gsap.timeline();
  if (pieces.length) {
    tl.from(
      pieces,
      { ...PIECE, scale: 0, duration: POP, ease: "back.out(2.5)", stagger: STAGGER },
      START,
    );
  }
  pileIn(tl, ctx.layer, START);
  // The overshoot peaks at about 60% of the pop: that is when the last floret "lands".
  const land = START + POP * 0.6 + STAGGER * Math.max(0, pieces.length - 1);
  const settle = lastEnd(START, POP, STAGGER, pieces.length);
  return remember(seal(tl, { land, settle, end: settle + 0.05 }), { kind: "pick", ctx });
};
