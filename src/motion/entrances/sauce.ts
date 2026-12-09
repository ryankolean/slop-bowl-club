// Sauce (brand guide section 6, Saucing the bowl; C7): a drizzle is revealed by drawing the wide
// mask stroke along its center line, 1000 ms at an even squeeze, with the bottle tip riding the line;
// a dollop drops, squashes and spreads, 450 ms. Goo comes off before any redraw (the registry sets it
// again on a dollop once it lands), so a filtered layer is never animated.
import { BOWL } from "../../art/types.ts";
import { clearGoo } from "../goo.ts";
import { gsap } from "../gsap.ts";
import type { SauceEntranceFn, Timeline } from "../types.ts";
import { fadeIn, parts, remember, seal } from "./shared.ts";

const DRAW = 1;
const TIP_FADE = 0.15;
const DROP = 0.2;
const SQUASH = 0.1;
const SPREAD = 0.15;
// Without SVG geometry (no getTotalLength) DrawSVG cannot measure a stroke; fade instead.
const FALLBACK_FADE = 0.3;

const STROKES = ["edge", "color", "highlight"] as const;

function strokes(layer: SVGGElement): SVGElement[] {
  return STROKES.flatMap((n) => parts(layer, n));
}

function measurable(el: SVGElement | undefined): el is SVGGeometryElement {
  return typeof (el as Partial<SVGGeometryElement> | undefined)?.getTotalLength === "function";
}

/** Moves the bottle tip to `t` (0 to 1) along the reveal line, by its transform attribute. */
function rideTo(tip: Element, line: SVGGeometryElement, length: number, t: number): void {
  const p = line.getPointAtLength(length * t);
  tip.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
}

export const drizzle: SauceEntranceFn = (layer, color, reduced) => {
  clearGoo(layer);
  const recipe = { kind: "sauce", style: "drizzle", layer, color, reduced } as const;
  if (reduced) return remember(fadeIn(layer), recipe);
  const reveal = parts(layer, "reveal")[0];
  const tl = gsap.timeline();
  if (!measurable(reveal)) {
    tl.fromTo(
      layer,
      { opacity: 0 },
      { opacity: 1, duration: FALLBACK_FADE, ease: "power1.out" },
      0,
    );
    return remember(
      seal(tl, { land: FALLBACK_FADE, settle: FALLBACK_FADE, end: FALLBACK_FADE }),
      recipe,
    );
  }
  tl.fromTo(reveal, { drawSVG: "0%" }, { drawSVG: "100%", duration: DRAW, ease: "none" }, 0);
  const tip = parts(layer, "tip")[0];
  if (tip) {
    const length = reveal.getTotalLength();
    const ride = { t: 0 };
    tl.fromTo(
      ride,
      { t: 0 },
      {
        t: 1,
        duration: DRAW,
        ease: "none",
        onUpdate: () => {
          rideTo(tip, reveal, length, ride.t);
        },
      },
      0,
    );
    tl.fromTo(tip, { opacity: 0 }, { opacity: 1, duration: 0.08, ease: "none" }, 0);
    tl.to(tip, { opacity: 0, duration: TIP_FADE, ease: "power1.out" }, DRAW);
  }
  const end = DRAW + (tip ? TIP_FADE : 0);
  return remember(seal(tl, { land: DRAW, settle: end, end }), recipe);
};

function centerOf(el: SVGElement | undefined): { x: number; y: number } {
  try {
    const box = (el as SVGGraphicsElement | undefined)?.getBBox();
    if (box && box.width > 0) return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  } catch {
    // Not rendered yet (or no SVG geometry): the bowl center is where dollops pool anyway.
  }
  return { x: BOWL.cx, y: BOWL.cy };
}

/**
 * The shared spread point as each stroke's own `transformOrigin`, in px from its own box (which
 * ignores its transform). Not `svgOrigin`: GSAP maps that through the stroke's current matrix when
 * a tween starts, and the drop starts from the dollop's raised, shrunk state, so the origin moved
 * and the dollop settled 260 units above where the static bowl draws it (T25d, SUMMIT-537).
 */
function originAt(c: { x: number; y: number }) {
  return (_i: number, el: SVGElement): string => {
    try {
      const box = (el as SVGGraphicsElement).getBBox();
      return `${String(c.x - box.x)}px ${String(c.y - box.y)}px`;
    } catch {
      return "50% 50%";
    }
  };
}

export const dollop: SauceEntranceFn = (layer, color, reduced) => {
  clearGoo(layer);
  const recipe = { kind: "sauce", style: "dollop", layer, color, reduced } as const;
  if (reduced) return remember(fadeIn(layer), recipe);
  const blob = strokes(layer);
  const tl: Timeline = gsap.timeline();
  if (blob.length) {
    const c = centerOf(parts(layer, "color")[0]);
    const origin = { transformOrigin: originAt(c) };
    tl.fromTo(
      blob,
      { ...origin, y: -140, scale: 0.35, opacity: 0 },
      { ...origin, y: 0, scale: 1, opacity: 1, duration: DROP, ease: "power2.in" },
      0,
    );
    // Squashes to 0.8 on landing and spreads, then settles to its drawn size.
    tl.to(
      blob,
      { ...origin, scaleX: 1.2, scaleY: 0.8, duration: SQUASH, ease: "power1.out" },
      DROP,
    );
    tl.to(
      blob,
      { ...origin, scaleX: 1, scaleY: 1, duration: SPREAD, ease: "power2.out" },
      DROP + SQUASH,
    );
  }
  const end = DROP + SQUASH + SPREAD;
  return remember(seal(tl, { land: DROP, settle: end, end }), recipe);
};
