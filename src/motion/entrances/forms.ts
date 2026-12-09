// The per-form set downs (brand guide section 6, Durations and easing). Every topping is set down
// in its spot and lands with its form's small character; overshoot only where the guide allows it
// (the chunk's landing squash, the floret pop, the base squash and settle).
import type { EntranceFn } from "../types.ts";
import { AT_SPOT, EASE, LIFT, U, parts, pickEntrance, setDown } from "./shared.ts";

/** Chunk: set down, with a landing squash (scaleY 0.96 at 70%), 380 ms. */
export const chunk: EntranceFn = (ctx) =>
  pickEntrance(ctx, (tl, el) => {
    const land = 0.38 * 0.7;
    if (el.length) {
      tl.fromTo(
        el,
        { ...AT_SPOT, y: -LIFT, scaleX: 1.1, scaleY: 1.1, opacity: 0 },
        { ...AT_SPOT, y: 0, scaleX: 1, scaleY: 0.96, opacity: 1, duration: land, ease: EASE },
        0,
      );
      tl.to(el, { ...AT_SPOT, scaleY: 1, duration: 0.38 - land, ease: EASE }, land);
    }
    return { land, settle: 0.38, end: 0.38 };
  });

/** Slice: set down while the fan opens, scaleX 0.7 and -14 degrees to flat, 420 ms. */
export const slice: EntranceFn = (ctx) =>
  pickEntrance(ctx, (tl, el) => {
    if (el.length) {
      tl.fromTo(
        el,
        { ...AT_SPOT, y: -LIFT, rotation: -14, scaleX: 0.7, scaleY: 1, opacity: 0 },
        { ...AT_SPOT, y: 0, rotation: 0, scaleX: 1, opacity: 1, duration: 0.42, ease: EASE },
        0,
      );
    }
    return { land: 0.36, settle: 0.42, end: 0.42 };
  });

/** Shred: set down with a sway, -6 then 4 then 0 degrees, 520 ms, ease-out. */
export const shred: EntranceFn = (ctx) =>
  pickEntrance(ctx, (tl, el) => {
    const sway = 0.52 * 0.6;
    if (el.length) {
      tl.fromTo(
        el,
        { ...AT_SPOT, y: -LIFT, rotation: -6, opacity: 0 },
        { ...AT_SPOT, y: -6 * U, rotation: 4, opacity: 1, duration: sway, ease: "power1.out" },
        0,
      );
      tl.to(el, { ...AT_SPOT, y: 0, rotation: 0, duration: 0.52 - sway, ease: "power1.out" }, sway);
    }
    return { land: sway, settle: 0.52, end: 0.52 };
  });

/** Round: rolls in from the rim side of its spot with a quarter turn and settles, 450 ms. */
export const round: EntranceFn = (ctx) =>
  pickEntrance(ctx, (tl, el) => {
    const s = ctx.spot;
    const dx = s ? s.x - 500 : 0;
    const dy = s ? s.y - 500 : -1;
    const len = Math.hypot(dx, dy) || 1;
    const travel = 30 * U;
    if (el.length) {
      tl.fromTo(
        el,
        { ...AT_SPOT, x: (dx / len) * travel, y: (dy / len) * travel, rotation: -90, opacity: 0 },
        { ...AT_SPOT, x: 0, y: 0, rotation: 0, opacity: 1, duration: 0.45, ease: EASE },
        0,
      );
    }
    return { land: 0.36, settle: 0.45, end: 0.45 };
  });

/** Floret: pops in from (all but) scale 0, back.out(1.4), 380 ms. */
export const floret: EntranceFn = (ctx) =>
  pickEntrance(ctx, (tl, el) => {
    if (el.length) {
      tl.fromTo(
        el,
        // Not 0: an svgOrigin cannot be mapped through a singular matrix.
        { ...AT_SPOT, scale: 0.01 },
        { ...AT_SPOT, scale: 1, duration: 0.38, ease: "back.out(1.4)" },
        0,
      );
      tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.12, ease: "none" }, 0);
    }
    // The overshoot peaks at about 60% of the pop: that is when it "lands".
    return { land: 0.38 * 0.6, settle: 0.38, end: 0.38 };
  });

const BASE_ORIGIN = { svgOrigin: "500 500", smoothOrigin: false } as const;

/**
 * Grain: a base fills the bowl, fading in and scaling from 0.9 through a 0.94 squash to 1, 450 ms.
 * A grain topping (lentils) has no base group and is set down like any portion.
 */
export const grain: EntranceFn = (ctx) =>
  pickEntrance(ctx, (tl, el) => {
    const base = parts(ctx.layer, "base");
    if (!base.length) return setDown(tl, el);
    const squash = 0.45 * 0.6;
    tl.fromTo(
      base,
      { ...BASE_ORIGIN, scale: 0.9, opacity: 0 },
      { ...BASE_ORIGIN, scaleX: 1.01, scaleY: 0.94, opacity: 1, duration: squash, ease: EASE },
      0,
    );
    tl.to(
      base,
      { ...BASE_ORIGIN, scaleX: 1, scaleY: 1, duration: 0.45 - squash, ease: EASE },
      squash,
    );
    return { land: squash, settle: 0.45, end: 0.45 };
  });
