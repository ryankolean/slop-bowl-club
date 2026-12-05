// Sauce (spec, Animation choreography > Sauce; W22 C): DrawSVG reveals a drizzle's strokes; a
// dollop drops and spreads. Goo comes off before any redraw (it is set again by the registry once
// the draw ends), so a filtered layer is never animated.
import { BOWL } from "../../art/types.ts";
import { clearGoo } from "../goo.ts";
import { gsap } from "../gsap.ts";
import type { SauceEntranceFn, Timeline } from "../types.ts";
import { fadeIn, parts, remember, seal } from "./shared.ts";

const DRAW = 0.7;
const DRAW_STAGGER = 0.04;
const DROP = 0.3;
const SPREAD = 0.37;
// Without SVG geometry (no getTotalLength) DrawSVG cannot measure a stroke; fade instead.
const FALLBACK_FADE = 0.3;

const STROKES = ["edge", "color", "highlight"] as const;

function strokes(layer: SVGGElement): SVGElement[] {
  return STROKES.flatMap((n) => parts(layer, n));
}

function measurable(el: SVGElement): boolean {
  return typeof (el as Partial<SVGGeometryElement>).getTotalLength === "function";
}

export const drizzle: SauceEntranceFn = (layer, color, reduced) => {
  clearGoo(layer);
  const recipe = { kind: "sauce", style: "drizzle", layer, color, reduced } as const;
  if (reduced) return remember(fadeIn(layer), recipe);
  const paths = strokes(layer);
  const tl = gsap.timeline();
  if (!paths.length || !paths.every(measurable)) {
    tl.fromTo(layer, { opacity: 0 }, { opacity: 1, duration: FALLBACK_FADE, ease: "power1.out" }, 0);
    return remember(seal(tl, { land: FALLBACK_FADE, settle: FALLBACK_FADE, end: FALLBACK_FADE }), recipe);
  }
  tl.fromTo(
    paths,
    { drawSVG: "0%" },
    { drawSVG: "100%", duration: DRAW, ease: "power1.inOut", stagger: DRAW_STAGGER },
    0,
  );
  const settle = DRAW + DRAW_STAGGER * (paths.length - 1);
  return remember(seal(tl, { land: DRAW, settle, end: settle }), recipe);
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
    tl.to(
      blob,
      {
        ...origin,
        keyframes: [
          { scaleX: 1.18, scaleY: 0.82, duration: SPREAD * 0.3, ease: "power1.out" },
          { scaleX: 1, scaleY: 1, duration: SPREAD * 0.7, ease: "elastic.out(1, 0.5)" },
        ],
      },
      DROP,
    );
  }
  return remember(seal(tl, { land: DROP, settle: DROP + SPREAD, end: DROP + SPREAD }), recipe);
};
