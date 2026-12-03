// Grain: a few grain clusters stagger-fall from above, then the mound scales up with a squash and
// settles (spec, Animation choreography).
import { gsap } from "../gsap.ts";
import type { EntranceFn } from "../types.ts";
import { PIECE, fadeIn, lastEnd, parts, remember, seal, showPieces } from "./shared.ts";

const FALL = 0.28;
const STAGGER = 0.04;
const MOUND = { grow: 0.22, rebound: 0.1, rest: 0.12 } as const;
// The mound grows from its lower middle, so it rises out of the bowl floor.
const ORIGIN = { transformOrigin: "50% 70%" } as const;

export const grain: EntranceFn = (ctx) => {
  if (ctx.reduced) return remember(fadeIn(ctx.layer), { kind: "pick", ctx });
  const pieces = parts(ctx.layer, "piece");
  const pile = parts(ctx.layer, "pile");
  const image = parts(ctx.layer, "pile-image");
  const tl = gsap.timeline();
  if (pieces.length) {
    tl.from(
      pieces,
      { ...PIECE, y: "-=200", duration: FALL, ease: "power1.in", stagger: STAGGER },
      0,
    );
  }
  showPieces(tl, pieces, 0, STAGGER);
  const land = pieces.length ? lastEnd(0, FALL, STAGGER, pieces.length) : 0.12;
  const mound = land - 0.1;
  if (pile.length) {
    tl.fromTo(pile, { opacity: 0 }, { opacity: 1, duration: 0.15, ease: "power1.out" }, mound);
  }
  if (image.length) {
    tl.fromTo(
      image,
      { ...ORIGIN, scaleX: 0.3, scaleY: 0.3 },
      { ...ORIGIN, scaleX: 1.12, scaleY: 0.88, duration: MOUND.grow, ease: "power2.out" },
      mound,
    );
    const rebound = mound + MOUND.grow;
    tl.to(
      image,
      { ...ORIGIN, scaleX: 0.96, scaleY: 1.05, duration: MOUND.rebound, ease: "sine.inOut" },
      rebound,
    );
    tl.to(
      image,
      { ...ORIGIN, scaleX: 1, scaleY: 1, duration: MOUND.rest, ease: "sine.out" },
      rebound + MOUND.rebound,
    );
  }
  const end = mound + MOUND.grow + MOUND.rebound + MOUND.rest;
  return remember(seal(tl, { land, settle: mound + MOUND.grow, end }), { kind: "pick", ctx });
};
