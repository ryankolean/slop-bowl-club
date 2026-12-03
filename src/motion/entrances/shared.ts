// Shared pieces of the C7 entrances. Every entrance animates the C6 parts of its layer
// (`data-part` = piece, pile, pile-image) with transform and opacity only, and ends with the labels
// land, settle and end. Each timeline remembers how it was built, so `exit` can rebuild it on the
// leaving copy of the layer and play it backwards.
import type { PiecePlacement } from "../../art/types.ts";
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

/**
 * Pieces carry `translate(x y) rotate(r)` (C6). Tweening them around the parent's origin keeps
 * GSAP's x, y and rotation equal to the placement, the same convention as T24's reflow.
 */
export const PIECE = { svgOrigin: "0 0" } as const;

/** A piece's placement: from the context when it has one for that index, else from the DOM. */
export function placementOf(ctx: EntranceCtx, i: number, el: Element): PiecePlacement {
  return ctx.placements[i] ?? parsePlacement(el);
}

const TRANSFORM = /translate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*\)(?:\s*rotate\(\s*(-?[\d.]+))?/;

export function parsePlacement(el: Element): PiecePlacement {
  const m = TRANSFORM.exec(el.getAttribute("transform") ?? "");
  return { frame: 0, x: Number(m?.[1] ?? 0), y: Number(m?.[2] ?? 0), rot: Number(m?.[3] ?? 0), scale: 1 };
}

/** When the last of `n` staggered tweens ends. */
export function lastEnd(start: number, duration: number, stagger: number, n: number): number {
  return start + duration + stagger * Math.max(0, n - 1);
}

/**
 * Adds the C7 labels. A zero-length spacer at `end` keeps the timeline at its planned length even
 * when the layer has no pieces yet (placeholder art has no atlas), so replay timing never depends
 * on what art has landed.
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

/** Spec: when the pieces land, the pile fades and scales in underneath them. */
export function pileIn(tl: Timeline, layer: Element, at: number): void {
  const pile = parts(layer, "pile");
  const image = parts(layer, "pile-image");
  if (pile.length) {
    tl.fromTo(pile, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power1.out" }, at);
  }
  if (image.length) {
    tl.fromTo(
      image,
      { scale: 0.9, transformOrigin: "50% 50%" },
      { scale: 1, transformOrigin: "50% 50%", duration: 0.3, ease: "back.out(1.6)" },
      at,
    );
  }
}

/** Pieces show up as their own motion starts, so none hangs in the air waiting for its turn. */
export function showPieces(tl: Timeline, pieces: Element[], at: number, stagger: number): void {
  if (!pieces.length) return;
  tl.fromTo(pieces, { opacity: 0 }, { opacity: 1, duration: 0.08, ease: "none", stagger }, at);
}
