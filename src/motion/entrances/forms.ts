// The per-form set-downs (design section 2; brand guide section 6, Durations and easing). Each
// recipe is an ordinary eased timeline on the topping's `portion` group, played in held drawings by
// `drive`: travel on 2s, one contact drawing, the settle. The tail follows: a soft jiggle, the
// still beat (ma) and one glint on glossy food. Labels: `land` is the contact drawing, `settle`
// ends the move (at most 700 ms), `end` ends the tail (at most 600 ms more).
import { SURFACE_BOX, fmt } from "../../art/geometry.ts";
import { effectsOn, glint, puff, ticks } from "../effects.ts";
import { RING } from "../../art/types.ts";
import { gsap } from "../gsap.ts";
import { DRAWING, drive, variation, type Phase } from "../stepped.ts";
import type { EntranceCtx, EntranceFn, Timeline } from "../types.ts";
import { GLOSSY, SOFT } from "./lists.ts";
import { AT_SPOT, U, parts, pickEntrance } from "./shared.ts";

const D2 = DRAWING.on2;
const D3 = DRAWING.on3;
/** The still beat after the settle, before any glint. */
const STILL = 0.15;
const GLINT = 0.2;
/** Every move starts this far above (or behind) its spot (guide: 8 u). */
const LIFT = 8 * U;

type Recipe = (
  inner: Timeline,
  el: SVGElement[],
  v: { k: number; rot: number },
  ctx: EntranceCtx,
) => { land: number; phases: Phase[] };

/**
 * What lies on the food appears on the contact drawing: the contact shadow (a portion in the air casts
 * none) and the strip of base in front of the foot (without a foot it is a crescent of rice over the
 * toppings behind, or in an empty bowl). Their inline opacity is cleared once the move has settled, so
 * a later Portion change shows the shadow's own opacity again.
 */
function contactAt(tl: Timeline, inner: Timeline, layer: Element, land: number, settle: number) {
  const ground = [...parts(layer, "shadow"), ...parts(layer, "front")];
  if (!ground.length) return;
  const to = ground.map((s) => Number(s.getAttribute("opacity") ?? 1));
  inner.fromTo(ground, { opacity: 0 }, { opacity: (i: number) => to[i] ?? 1, duration: 0.001 }, land);
  tl.call(() => {
    gsap.set(ground, { clearProps: "opacity" });
  }, [], settle);
}

/** Builds a topping's set-down from its recipe, then adds the tail and the effects. */
function setDown(recipe: Recipe): EntranceFn {
  return (ctx) => {
    const base = parts(ctx.layer, "base");
    if (base.length) return scoopIn(ctx, base);
    return pickEntrance(ctx, (tl, el) => {
      const v = variation(ctx.itemId, ctx.spot?.index ?? 0);
      const inner = gsap.timeline({ paused: true });
      const { land, phases } = recipe(inner, el, v, ctx);
      const settle = phases[phases.length - 1]?.until ?? land;
      let still = settle;
      if (SOFT.has(ctx.itemId) && el.length) {
        // The jiggle's last drawing (back at rest) opens the still beat, as in the demo.
        inner.set(el, { ...AT_SPOT, scaleY: 1.03 }, settle);
        inner.set(el, { ...AT_SPOT, scaleY: 0.99 }, settle + D3);
        inner.set(el, { ...AT_SPOT, scaleY: 1 }, settle + 2 * D3);
        phases.push({ until: settle + 3 * D3, rate: null });
        still = settle + 2 * D3;
      }
      contactAt(tl, inner, ctx.layer, land, settle);
      drive(inner, phases, tl);
      const glossy = GLOSSY.has(ctx.itemId);
      if (effectsOn(ctx.layer, ctx.reduced)) {
        ticks(tl, ctx.layer, land);
        if (glossy) glint(tl, ctx.layer, still + STILL);
      }
      const end = Math.max(phases[phases.length - 1]?.until ?? 0, still + STILL + (glossy ? GLINT : 0));
      return { land, settle, end };
    });
  };
}

/** Chunk, chopsticks place: lowered on 2s, one squashed contact drawing, a smooth settle. */
const chopsticks: Recipe = (inner, el, v) => {
  const lower = 0.25 * v.k;
  const settle = 0.16 * v.k;
  if (el.length) {
    inner.fromTo(
      el,
      { ...AT_SPOT, y: -LIFT, rotation: v.rot, scaleX: 1.12, scaleY: 1.12 },
      { ...AT_SPOT, y: 0, rotation: 0, scaleX: 1, scaleY: 1, duration: lower, ease: "power2.in" },
      0,
    );
    inner.fromTo(el, { opacity: 0 }, { opacity: 1, duration: lower * 0.34, ease: "none" }, 0);
    inner.set(el, { ...AT_SPOT, scaleX: 1.04, scaleY: 0.96 }, lower);
    inner.to(el, { ...AT_SPOT, scaleX: 1, scaleY: 1, duration: settle, ease: "back.out(1.4)" }, lower + D2);
  }
  return {
    land: lower,
    phases: [
      { until: lower, rate: D2 },
      { until: lower + D2, rate: null },
      { until: lower + D2 + settle, rate: null },
    ],
  };
};

/** Slice, fan lay: slides in from behind its spot in 3 drawings, overshoots 1 degree, no squash. */
const fanLay: Recipe = (inner, el, v) => {
  const lay = 0.375 * v.k;
  if (el.length) {
    inner.fromTo(
      el,
      { ...AT_SPOT, y: -LIFT, rotation: -6 + v.rot },
      { ...AT_SPOT, y: 0, rotation: 1, duration: lay, ease: "power2.out" },
      0,
    );
    inner.fromTo(el, { opacity: 0 }, { opacity: 1, duration: lay * 0.34, ease: "none" }, 0);
    inner.to(el, { ...AT_SPOT, rotation: 0, duration: 2 * D3, ease: "none" }, lay);
  }
  return {
    land: lay,
    phases: [
      { until: lay, rate: D3 },
      { until: lay + 2 * D3, rate: D3 },
    ],
  };
};

/** Shred, nest drop: lowers on 2s while the `lift` group sways on 3s; a 2% contact squash. */
const nestDrop: Recipe = (inner, el, v, ctx) => {
  const drop = 0.42 * v.k;
  if (el.length) {
    inner.fromTo(
      el,
      { ...AT_SPOT, y: -LIFT, scale: 1.08 },
      { ...AT_SPOT, y: 0, scale: 1, duration: drop, ease: "power2.in" },
      0,
    );
    inner.fromTo(el, { opacity: 0 }, { opacity: 1, duration: drop * 0.2, ease: "none" }, 0);
    inner.set(el, { ...AT_SPOT, scaleX: 1.02, scaleY: 0.98 }, drop);
    inner.set(el, { ...AT_SPOT, scaleX: 1, scaleY: 1 }, drop + D2);
  }
  const lift = parts(ctx.layer, "lift");
  if (lift.length) {
    // The sway runs at its own rate (on 3s), so it has its own stepped driver.
    const sway = gsap.timeline({ paused: true });
    sway.fromTo(
      lift,
      { ...AT_SPOT, rotation: -6 + v.rot },
      {
        keyframes: [{ ...AT_SPOT, rotation: 4 }, { ...AT_SPOT, rotation: 0 }],
        duration: drop,
        ease: "none",
      },
      0,
    );
    drive(sway, [{ until: drop, rate: D3 }], inner);
  }
  return {
    land: drop,
    phases: [
      { until: drop, rate: D2 },
      { until: drop + 2 * D2, rate: null },
    ],
  };
};

/** Round, pour and settle: level from the nearer side with a 10 degree tilt on 2s, then a 2-drawing jitter. */
const pour: Recipe = (inner, el, v, ctx) => {
  const roll = 0.38 * v.k;
  const side = (ctx.spot?.x ?? RING.cx) < RING.cx ? -1 : 1;
  const travel = 20 * U;
  if (el.length) {
    inner.fromTo(
      el,
      { ...AT_SPOT, x: side * travel, rotation: -10 + v.rot },
      { ...AT_SPOT, x: 0, rotation: 0, duration: roll, ease: "power2.out" },
      0,
    );
    inner.fromTo(el, { opacity: 0 }, { opacity: 1, duration: roll * 0.25, ease: "none" }, 0);
    inner.set(el, { ...AT_SPOT, x: U }, roll);
    inner.set(el, { ...AT_SPOT, x: -U }, roll + D2);
    inner.set(el, { ...AT_SPOT, x: 0 }, roll + 2 * D2);
  }
  return {
    land: roll,
    phases: [
      { until: roll, rate: D2 },
      { until: roll + 3 * D2, rate: null },
    ],
  };
};

/** Floret, pop: grows from (all but) nothing past full size and back, back.out(1.4), on 2s. */
const pop: Recipe = (inner, el, v) => {
  const grow = 0.38 * v.k;
  if (el.length) {
    // Not 0: an svgOrigin cannot be mapped through a singular matrix.
    inner.fromTo(
      el,
      { ...AT_SPOT, scale: 0.01, rotation: v.rot },
      { ...AT_SPOT, scale: 1, rotation: 0, duration: grow, ease: "back.out(1.4)" },
      0,
    );
    inner.fromTo(el, { opacity: 0 }, { opacity: 1, duration: grow * 0.3, ease: "none" }, 0);
  }
  // The overshoot peaks at about 70% of the pop: that is when it lands.
  return { land: grow * 0.7, phases: [{ until: grow, rate: D2 }] };
};

/** A base grows around the middle of the food's surface. */
const BASE_ORIGIN = {
  svgOrigin: `${fmt(SURFACE_BOX.x + SURFACE_BOX.w / 2)} ${fmt(SURFACE_BOX.y + SURFACE_BOX.h / 2)}`,
  smoothOrigin: false,
} as const;
/** How far below its place a base starts to rise (guide: 14 u). */
const RISE = 14 * U;

export const chunk: EntranceFn = setDown(chopsticks);
/** A grain topping (lentils) is placed like a chunk. */
export const grain: EntranceFn = setDown(chopsticks);
export const slice: EntranceFn = setDown(fanLay);
export const shred: EntranceFn = setDown(nestDrop);
export const round: EntranceFn = setDown(pour);
export const floret: EntranceFn = setDown(pop);

/**
 * Scoop: the bowl fills. A base of any form rises to level from 14 u below while it grows from 0.94,
 * with a 3% squash, 450 ms on 3s, and puffs at the rim on contact.
 */
function scoopIn(ctx: EntranceCtx, base: SVGElement[]): Timeline {
  return pickEntrance(ctx, (tl) => {
    const v = variation(ctx.itemId, 0);
    const scoop = 0.45 * v.k;
    const inner = gsap.timeline({ paused: true });
    inner.fromTo(
      base,
      { ...BASE_ORIGIN, scale: 0.94, opacity: 0 },
      { ...BASE_ORIGIN, scaleX: 1.03, scaleY: 0.97, opacity: 1, duration: scoop / 2, ease: "power2.out" },
      0,
    );
    inner.to(base, { ...BASE_ORIGIN, scaleX: 1, scaleY: 1, duration: scoop / 2, ease: "power2.out" }, scoop / 2);
    // Gentler than the growth, or the first held drawing would already be level.
    inner.fromTo(base, { y: RISE }, { y: 0, duration: scoop, ease: "power1.out" }, 0);
    drive(inner, [{ until: scoop, rate: D3 }], tl);
    const land = scoop / 2;
    if (effectsOn(ctx.layer, ctx.reduced)) puff(tl, ctx.layer, land);
    return { land, settle: scoop, end: Math.max(scoop, land + 0.3 + 0.08) };
  });
}
