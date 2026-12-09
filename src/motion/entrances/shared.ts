// Shared pieces of the C7 entrances (brand guide section 6, Set down rows). A topping's entrance
// animates its `portion` group (C6: inside the spot's translate and outside the turned `pose`, so
// "lowered from above" is screen up); a base's animates its `base` group around the bowl center.
// Transform and opacity only, and every timeline ends with the labels land, settle and end. Each
// timeline remembers how it was built, so `exit` can rebuild it on the leaving copy of the layer
// and play it backwards.
import { RING } from "../../art/types.ts";
import { gsap } from "../gsap.ts";
import { REDUCED_FADE_SECONDS } from "../types.ts";
import type { EntranceCtx, SauceStyle, Timeline } from "../types.ts";

export type Recipe =
  | { kind: "pick"; ctx: EntranceCtx }
  | { kind: "sauce"; style: SauceStyle; layer: SVGGElement; color: string; reduced: boolean };

const recipes = new WeakMap<Timeline, Recipe>();

export function remember(tl: Timeline, recipe: Recipe): Timeline {
  recipes.set(tl, recipe);
  return tl;
}

export function recipeOf(tl: Timeline): Recipe | undefined {
  return recipes.get(tl);
}

export function parts(layer: Element, name: string): SVGElement[] {
  return Array.from(layer.querySelectorAll<SVGElement>(`[data-part="${name}"]`));
}

/** The guide's motion distances are in the 200-unit demo bowl; this is one of them here. */
export const U = RING.unit;
/** Set down starts this far above the spot (guide: 24 px on the 200-unit bowl). */
export const LIFT = 24 * U;
/**
 * The portion group scales and turns around the spot's center, its parent's origin. GSAP's
 * smoothOrigin would add an x/y offset each time a tween sets svgOrigin on an element it has already
 * transformed, so an entrance built twice (a replay, a rapid repick) would end off its spot.
 */
export const AT_SPOT = { svgOrigin: "0 0", smoothOrigin: false } as const;
export const EASE = "power2.out";

/**
 * Adds the C7 labels. A zero-length spacer at `end` keeps the timeline at its planned length even
 * when the layer has nothing to move yet, so replay timing never depends on what art has landed.
 */
export function seal(tl: Timeline, at: { land: number; settle: number; end: number }): Timeline {
  const end = Math.max(at.end, at.settle, at.land, tl.duration());
  tl.addLabel("land", at.land);
  tl.addLabel("settle", Math.max(at.land, at.settle));
  tl.set({}, {}, end);
  tl.addLabel("end", end);
  return tl;
}

/** Reduced motion: the whole layer fades in once, 150 ms. */
export function fadeIn(layer: Element): Timeline {
  const tl = gsap.timeline();
  tl.fromTo(layer, { opacity: 0 }, { opacity: 1, duration: REDUCED_FADE_SECONDS, ease: "none" }, 0);
  return seal(tl, { land: 0, settle: REDUCED_FADE_SECONDS, end: REDUCED_FADE_SECONDS });
}

/** The portion group(s) of a topping layer. */
export function portionOf(ctx: EntranceCtx): SVGElement[] {
  return parts(ctx.layer, "portion");
}

/** Builds a pick entrance: the reduced fade, or `build` on the layer's portion. */
export function pickEntrance(
  ctx: EntranceCtx,
  build: (tl: Timeline, targets: SVGElement[]) => { land: number; settle: number; end: number },
): Timeline {
  if (ctx.reduced) return remember(fadeIn(ctx.layer), { kind: "pick", ctx });
  const tl = gsap.timeline();
  const at = build(tl, portionOf(ctx));
  return remember(seal(tl, at), { kind: "pick", ctx });
}

/** The plain set down: lowered from LIFT above, scale 1.1 to 1, fade in (guide: 380 ms). */
export function setDown(tl: Timeline, targets: SVGElement[], duration = 0.38) {
  if (targets.length) {
    tl.fromTo(
      targets,
      { ...AT_SPOT, y: -LIFT, scale: 1.1, opacity: 0 },
      { ...AT_SPOT, y: 0, scale: 1, opacity: 1, duration, ease: EASE },
      0,
    );
  }
  return { land: duration * 0.85, settle: duration, end: duration };
}
