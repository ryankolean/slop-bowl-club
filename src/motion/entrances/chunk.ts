// Chunk (W22 A): 6 to 10 pieces drop into the wedge with rotation, staggered 30 ms, then land with
// a squash (1.15 / 0.85) and settle. About 0.9 s for a full wedge.
import { gsap } from "../gsap.ts";
import type { EntranceFn } from "../types.ts";
import { PIECE, fadeIn, lastEnd, parts, pileIn, remember, seal, showPieces } from "./shared.ts";

const START = 0.12;
const DROP = 0.32;
const STAGGER = 0.03;
const SQUASH = 0.22;

export const chunk: EntranceFn = (ctx) => {
  if (ctx.reduced) return remember(fadeIn(ctx.layer), { kind: "pick", ctx });
  const pieces = parts(ctx.layer, "piece");
  const tl = gsap.timeline();
  if (pieces.length) {
    tl.from(
      pieces,
      {
        ...PIECE,
        y: "-=260",
        rotation: (i: number) => `-=${String(90 + (i % 4) * 25)}`,
        duration: DROP,
        ease: "power2.in",
        stagger: STAGGER,
      },
      START,
    );
    tl.to(
      pieces,
      {
        ...PIECE,
        keyframes: [
          { scaleX: 1.15, scaleY: 0.85, duration: SQUASH * 0.35, ease: "power1.out" },
          { scaleX: 1, scaleY: 1, duration: SQUASH * 0.65, ease: "back.out(2)" },
        ],
        stagger: STAGGER,
      },
      START + DROP,
    );
  }
  showPieces(tl, pieces, START, STAGGER);
  const land = lastEnd(START, DROP, STAGGER, pieces.length);
  pileIn(tl, ctx.layer, land - 0.1);
  return remember(seal(tl, { land, settle: land + SQUASH, end: land + SQUASH }), {
    kind: "pick",
    ctx,
  });
};
