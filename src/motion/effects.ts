// The effects layer (design section 3): small vector beats in the art's own line, `--c-art-line`.
// Only a live bowl draws them: its svg carries a `data-fx-host` group (Bowl, Hero). The export,
// the share card, the OG image and the video copy have none, so they never get an effect and the
// video drawer never sees one. Every effect is a transient node, removed when its beat ends, so the
// bowl's node budget holds at rest. Never under reduced motion, never on a leaving copy.
import { MOTION_UNIT } from "../art/types.ts";
import { gsap } from "./gsap.ts";
import { DRAWING, stepped } from "./stepped.ts";
import type { Timeline } from "./types.ts";

const NS = "http://www.w3.org/2000/svg";
const U = MOTION_UNIT;
const LINE = "var(--c-art-line)";
const CREAM = "var(--c-card)";
/** The kit outlines' stroke at bowl scale (guide: 1.2 on the 200-unit bowl). */
const STROKE = 1.2 * U;
const CENTER = 500;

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

/** How far the portion reaches from its spot: half its edge, from the contact shadow (rx = s/3). */
function reach(layer: Element): number {
  const rx = Number(layer.querySelector('[data-part="shadow"]')?.getAttribute("rx") ?? 0);
  return rx > 0 ? rx * 1.5 : 30 * U;
}

/** The spot's angle from the bowl center, in degrees: the portion's outer edge faces this way. */
function outward(spot: Element): number {
  const m = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/.exec(spot.getAttribute("transform") ?? "");
  const x = Number(m?.[1] ?? CENTER) - CENTER;
  const y = Number(m?.[2] ?? 0) - CENTER;
  return (Math.atan2(y, x) * 180) / Math.PI;
}

/** Contact ticks: 4 short strokes from the outer edge; 80 ms draw on, then a 120 ms fade. */
export function ticks(tl: Timeline, layer: Element, at: number): void {
  const spot = layer.querySelector('[data-part="spot"]');
  if (!spot) return;
  const g = group(spot, "ticks");
  const r0 = reach(layer) * 0.86;
  const len = 5 * U;
  const a0 = outward(spot);
  const lines = [-24, -8, 8, 24].map((d) => {
    const a = ((a0 + d) * Math.PI) / 180;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return node(
      "path",
      {
        d: `M${(c * r0).toFixed(1)} ${(s * r0).toFixed(1)}L${(c * (r0 + len)).toFixed(1)} ${(s * (r0 + len)).toFixed(1)}`,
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
  const o = -reach(layer) * 0.4;
  const s = star(g, o, o, 4.5 * U);
  const pop = gsap.timeline();
  pop.to(s, { scale: 1, duration: 0.1, ease: "power2.out" });
  pop.to(s, { scale: 0, duration: 0.1, ease: "power2.in" });
  const b = beat(g);
  b.add(stepped(pop, DRAWING.on3), 0);
  tl.add(b, at);
}

const CURL = "M0 0c-3-3 3-5 0-8";

/** Base puff: 3 cream curls at the top of the rim rise 6 u and fade, 300 ms on 3s. */
export function puff(tl: Timeline, layer: Element, at: number): void {
  const host = fxHost(layer);
  if (!host) return;
  const g = group(host, "puff");
  const b = beat(g);
  [-150, -90, -30].forEach((deg, i) => {
    const a = (deg * Math.PI) / 180;
    const r = 88 * U;
    const c = node(
      "g",
      {
        transform: `translate(${(CENTER + r * Math.cos(a)).toFixed(1)} ${(CENTER + r * Math.sin(a)).toFixed(1)}) scale(${U.toFixed(3)})`,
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
    const a = ((i * 60 - 60) * Math.PI) / 180;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r = 100 * U;
    return node(
      "path",
      {
        d: `M${(CENTER + c * r).toFixed(1)} ${(CENTER + s * r).toFixed(1)}L${(CENTER + c * (r + len)).toFixed(1)} ${(CENTER + s * (r + len)).toFixed(1)}`,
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
      { transform: `translate(${(CENTER + side * 18 * U).toFixed(1)} ${(CENTER - 40 * U).toFixed(1)}) scale(${U.toFixed(3)})` },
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
