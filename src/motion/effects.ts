// The effects layer (design section 3): small vector beats in the art's own line, `--c-art-line`.
// Only a live bowl draws them: its svg carries a `data-fx-host` group (Bowl, Hero). The export,
// the share card, the OG image and the video copy have none, so they never get an effect and the
// video drawer never sees one. Every effect is a transient node, removed when its beat ends, so the
// bowl's node budget holds at rest. Never under reduced motion, never on a leaving copy.
import { BOWL, MOTION_UNIT } from "../art/types.ts";
import { MOUND, VECTOR_BOWL, restShadow } from "../art/geometry.ts";
import { gsap } from "./gsap.ts";
import { DRAWING, stepped } from "./stepped.ts";
import type { Timeline } from "./types.ts";

const NS = "http://www.w3.org/2000/svg";
const U = MOTION_UNIT;
const LINE = "var(--c-art-line)";
const CREAM = "var(--c-card)";
/** The kit outlines' stroke at bowl scale (guide: 1.2 on the 200-unit bowl). */
const STROKE = 1.2 * U;

type Point = { x: number; y: number };

/** The point at angle `a` (radians, 0 right, clockwise) on the inner rim's ellipse scaled by `k`. */
function onRim(a: number, k: number): Point {
  const { cx, rim } = BOWL;
  return { x: cx + k * rim.rx * Math.cos(a), y: rim.cy + k * rim.ry * Math.sin(a) };
}

/** The point at angle `a` that is `off` units outside the lip's outer edge. */
export function offLip(a: number, off: number): Point {
  const { cx, cy, rx, ry } = VECTOR_BOWL.rim;
  return { x: cx + (rx + off) * Math.cos(a), y: cy + (ry + off) * Math.sin(a) };
}

/** A `len` long stroke from `from`, pointing away from `center`. */
function strokeOut(from: Point, center: Point, len: number): string {
  const [dx, dy] = [from.x - center.x, from.y - center.y];
  const k = len / (Math.hypot(dx, dy) || 1);
  const f = (n: number) => n.toFixed(1);
  return `M${f(from.x)} ${f(from.y)}L${f(from.x + dx * k)} ${f(from.y + dy * k)}`;
}

function node<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
  parent: Element,
): SVGElementTagNameMap[K] {
  const e = parent.ownerDocument.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent.appendChild(e);
  return e;
}

/** The live bowl's effects host, or null in an export copy. */
export function fxHost(layer: Element): SVGGElement | null {
  return layer.closest("svg")?.querySelector<SVGGElement>("[data-fx-host]") ?? null;
}

/** Whether effects play for this layer: a live bowl, motion on, not a leaving copy. */
export function effectsOn(layer: Element, reduced: boolean): boolean {
  return !reduced && layer.getAttribute("data-leaving") !== "true" && fxHost(layer) !== null;
}

/** A fresh effect group in `parent`, tagged `kind`; an earlier one of that kind is dropped first. */
function group(parent: Element, kind: string): SVGGElement {
  for (const old of parent.querySelectorAll(`:scope > [data-fx="${kind}"]`)) old.remove();
  return node("g", { "data-part": "fx", "data-fx": kind, "pointer-events": "none" }, parent);
}

/** A sub-timeline that removes its group when its beat ends, or when it is cut short. */
function beat(g: Element): Timeline {
  const drop = () => {
    g.remove();
  };
  return gsap.timeline({ onComplete: drop, onInterrupt: drop });
}

/** The portion's drawn size, standing on its spot. Its width comes from the contact shadow. */
function sizeOf(layer: Element): { w: number; h: number } {
  const num = (part: string, attr: string) =>
    Number(layer.querySelector(`[data-part="${part}"]`)?.getAttribute(attr) ?? 0);
  const rx = num("shadow", "rx");
  const w = rx > 0 ? rx / restShadow(1).rx : 60 * U;
  const aspect = num("portion-image", "height") / num("portion-image", "width");
  return { w, h: w * (aspect > 0 && aspect < Infinity ? aspect : MOUND.h / MOUND.w) };
}

/** Contact ticks: 4 short strokes along the front of the foot; 80 ms draw on, then a 120 ms fade. */
export function ticks(tl: Timeline, layer: Element, at: number): void {
  const spot = layer.querySelector('[data-part="spot"]');
  if (!spot) return;
  const g = group(spot, "ticks");
  const { rx, ry } = restShadow(sizeOf(layer).w);
  const len = 5 * U;
  // The foot is an ellipse like the shadow's, its front edge at the spot. The ticks start just off it.
  const foot = { x: 0, y: -ry };
  const lines = [150, 110, 70, 30].map((d) => {
    const a = (d * Math.PI) / 180;
    const from = { x: rx * 1.08 * Math.cos(a), y: foot.y + (ry * 1.08 + U) * Math.sin(a) };
    return node(
      "path",
      {
        d: strokeOut(from, foot, len),
        fill: "none",
        style: `stroke:${LINE}`,
        "stroke-width": STROKE.toFixed(2),
        "stroke-linecap": "round",
        "stroke-dasharray": len.toFixed(1),
      },
      g,
    );
  });
  const b = beat(g);
  b.fromTo(lines, { strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.08, ease: "none" }, 0);
  b.to(lines, { opacity: 0, duration: 0.12, ease: "none" }, 0.08);
  // A stroke drawn to nothing still paints its round caps, so the group stays shut until contact.
  gsap.set(g, { opacity: 0 });
  b.set(g, { opacity: 1, immediateRender: false }, 0);
  tl.add(b, at);
}

/** A four-point star of radius `r` around 0 0. */
function starPath(r: number): string {
  const q = r * 0.14;
  const f = (n: number) => n.toFixed(1);
  return (
    `M0 ${f(-r)}Q${f(q)} ${f(-q)} ${f(r)} 0Q${f(q)} ${f(q)} 0 ${f(r)}` +
    `Q${f(-q)} ${f(q)} ${f(-r)} 0Q${f(-q)} ${f(-q)} 0 ${f(-r)}Z`
  );
}

/** One star at (x, y) in `parent`, scaled to nothing until it pops. */
function star(parent: Element, x: number, y: number, r: number): SVGGElement {
  const at = node("g", { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, parent);
  const s = node("g", {}, at);
  node(
    "path",
    {
      d: starPath(r),
      fill: "#fff",
      style: `stroke:${LINE}`,
      "stroke-width": (0.8 * U).toFixed(2),
      "stroke-linejoin": "round",
    },
    s,
  );
  gsap.set(s, { scale: 0 });
  return s;
}

/** Glint: one star on the portion's upper left, scale 0, 1, 0 over 200 ms on 3s. */
export function glint(tl: Timeline, layer: Element, at: number): void {
  const spot = layer.querySelector('[data-part="spot"]');
  if (!spot) return;
  const g = group(spot, "glint");
  const { w, h } = sizeOf(layer);
  const s = star(g, -0.2 * w, -0.7 * h, 4.5 * U);
  const pop = gsap.timeline();
  pop.to(s, { scale: 1, duration: 0.1, ease: "power2.out" });
  pop.to(s, { scale: 0, duration: 0.1, ease: "power2.in" });
  const b = beat(g);
  b.add(stepped(pop, DRAWING.on3), 0);
  tl.add(b, at);
}

const CURL = "M0 0c-3-3 3-5 0-8";

/** Base puff: 3 cream curls along the back of the rim rise 6 u and fade, 300 ms on 3s. */
export function puff(tl: Timeline, layer: Element, at: number): void {
  const host = fxHost(layer);
  if (!host) return;
  const g = group(host, "puff");
  const b = beat(g);
  [-150, -90, -30].forEach((deg, i) => {
    const at0 = onRim((deg * Math.PI) / 180, 0.9);
    const c = node(
      "g",
      {
        transform: `translate(${at0.x.toFixed(1)} ${at0.y.toFixed(1)}) scale(${U.toFixed(3)})`,
      },
      g,
    );
    const p = node("g", {}, c);
    node("path", { d: CURL, fill: "none", style: `stroke:${LINE}`, "stroke-width": 3.4, "stroke-linecap": "round" }, p);
    node("path", { d: CURL, fill: "none", style: `stroke:${CREAM}`, "stroke-width": 1.8, "stroke-linecap": "round" }, p);
    const rise = gsap.timeline();
    rise.fromTo(p, { y: 0, opacity: 0.95 }, { y: -6, opacity: 0, duration: 0.3, ease: "power1.out" });
    b.add(stepped(rise, DRAWING.on3), i * 0.04);
  });
  // The curls' start state renders as the beat is built; the group stays shut until contact.
  gsap.set(g, { opacity: 0 });
  b.set(g, { opacity: 1, immediateRender: false }, 0);
  tl.add(b, at);
}

const WISP = "M0 0c-4-5 4-9 0-14";

/**
 * Bowl full: 6 focus lines around the rim draw on and fade over 160 ms, then 2 steam wisps rise.
 * Null in an export copy or under reduced motion.
 */
export function bowlFull(root: SVGSVGElement, reduced: boolean): Timeline | null {
  const host = root.querySelector<SVGGElement>("[data-fx-host]");
  if (!host || reduced) return null;
  const g = group(host, "full");
  const b = beat(g);
  const len = 8 * U;
  const lines = Array.from({ length: 6 }, (_, i) => {
    const from = offLip(((i * 60 - 60) * Math.PI) / 180, 2 * U);
    return node(
      "path",
      {
        d: strokeOut(from, { x: BOWL.cx, y: BOWL.rim.cy }, len),
        fill: "none",
        style: `stroke:${LINE}`,
        "stroke-width": STROKE.toFixed(2),
        "stroke-linecap": "round",
        "stroke-dasharray": len.toFixed(1),
      },
      g,
    );
  });
  b.fromTo(lines, { strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.08, ease: "none" }, 0);
  b.to(lines, { opacity: 0, duration: 0.08, ease: "none" }, 0.08);
  [-1, 1].forEach((side, i) => {
    const w = node(
      "g",
      // From the back of the food, where the idle steam rises.
      { transform: `translate(${(BOWL.cx + side * 18 * U).toFixed(1)} ${(BOWL.rim.cy - 0.75 * BOWL.rim.ry).toFixed(1)}) scale(${U.toFixed(3)})` },
      g,
    );
    const p = node("path", { d: WISP, fill: "none", style: `stroke:${CREAM}`, "stroke-width": 2.4, "stroke-linecap": "round" }, w);
    const rise = gsap.timeline();
    rise.fromTo(p, { y: 0, opacity: 0 }, { y: -10, opacity: 0.75, duration: 0.25, ease: "power1.out" });
    rise.to(p, { opacity: 0, duration: 0.25, ease: "power1.in" });
    b.add(stepped(rise, DRAWING.on3), 0.16 + i * 0.08);
  });
  return b;
}
