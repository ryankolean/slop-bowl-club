// Shred: strands flutter down, swaying side to side and rocking as they fall.
import { gsap } from "../gsap.ts";
import type { EntranceFn } from "../types.ts";
import { PIECE, fadeIn, lastEnd, parts, pileIn, remember, seal, showPieces } from "./shared.ts";

const FALL = 0.55;
const STAGGER = 0.03;

export const shred: EntranceFn = (ctx) => {
  if (ctx.reduced) return remember(fadeIn(ctx.layer), { kind: "pick", ctx });
  const pieces = parts(ctx.layer, "piece");
  const tl = gsap.timeline();
  if (pieces.length) {
    tl.from(pieces, { ...PIECE, y: "-=180", duration: FALL, ease: "power1.out", stagger: STAGGER }, 0);
    tl.from(
      pieces,
      {
        ...PIECE,
        x: (i: number) => `${i % 2 ? "-=" : "+="}28`,
        duration: FALL,
        ease: "sine.inOut",
        stagger: STAGGER,
      },
      0,
    );
    tl.from(
      pieces,
      {
        ...PIECE,
        rotation: (i: number) => `${i % 2 ? "+=" : "-="}40`,
        duration: FALL,
        ease: "elastic.out(1, 0.4)",
        stagger: STAGGER,
      },
      0,
    );
  }
  showPieces(tl, pieces, 0, STAGGER);
  const land = pieces.length ? lastEnd(0, FALL, STAGGER, pieces.length) : 0.2;
  pileIn(tl, ctx.layer, land - 0.2);
  return remember(seal(tl, { land, settle: land + 0.1, end: land + 0.15 }), { kind: "pick", ctx });
};
