// T60: the effects layer (design section 3). Effects play only in a live bowl (its svg has a
// `data-fx-host` group), never in an export copy, under reduced motion or on a leaving copy, and
// every effect node is gone once its beat ends.
import { afterEach, describe, expect, it } from "vitest";
import { bowlFull } from "../../src/motion/effects";
import { ENTRANCES, exit, finishAll, play } from "../../src/motion/registry";
import type { EntranceCtx } from "../../src/motion/types";

const SVG = "http://www.w3.org/2000/svg";
const SPOT = { index: 0, x: 600, y: 330, rot: 30, size: 400 };

function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  kids: Element[] = [],
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  for (const k of kids) e.appendChild(k);
  return e;
}

function bowl(live: boolean): SVGSVGElement {
  const svg = el("svg");
  if (live) svg.appendChild(el("g", { "data-fx-host": "" }));
  document.body.appendChild(svg);
  return svg;
}

function topping(svg: SVGSVGElement, itemId: string, leaving = false): SVGGElement {
  const layer = el(
    "g",
    { "data-layer": "wedge-0", "data-item": itemId, ...(leaving ? { "data-leaving": "true" } : {}) },
    [
      el("g", { "data-part": "spot", transform: "translate(600 330)" }, [
        el("g", { "data-part": "lift" }, [
          el("g", { "data-part": "portion" }, [
            el("ellipse", { "data-part": "shadow", rx: "40", opacity: "0.2" }),
            el("g", { "data-part": "pose" }, [el("image")]),
          ]),
        ]),
      ]),
    ],
  );
  svg.insertBefore(layer, svg.firstChild);
  return layer;
}

function ctx(layer: SVGGElement, itemId: string, reduced = false): EntranceCtx {
  return { layer, itemId, form: "chunk", portion: "regular", spot: SPOT, reduced };
}

const fx = (root: Element, kind: string) => root.querySelectorAll(`[data-fx="${kind}"]`);

afterEach(() => {
  finishAll();
  document.body.replaceChildren();
});

describe("effects", () => {
  it("a set-down in a live bowl draws 4 contact ticks inside its spot, gone at the end", () => {
    const svg = bowl(true);
    const layer = topping(svg, "chicken-breast");
    const tl = ENTRANCES.chunk(ctx(layer, "chicken-breast")).pause(0);
    const ticks = fx(layer.querySelector('[data-part="spot"]') as Element, "ticks");
    expect(ticks).toHaveLength(1);
    const lines = ticks[0]?.querySelectorAll("path") ?? [];
    expect(lines).toHaveLength(4);
    expect(lines[0]?.getAttribute("style")).toContain("var(--c-art-line)");
    tl.progress(1);
    expect(svg.querySelectorAll('[data-part="fx"]')).toHaveLength(0);
  });

  it("glossy food glints once after the still beat; matte food does not", () => {
    const svg = bowl(true);
    const tl = ENTRANCES.chunk(ctx(topping(svg, "chicken-thigh"), "chicken-thigh")).pause(0);
    expect(fx(svg, "glint")).toHaveLength(1);
    tl.progress(1);
    expect(fx(svg, "glint")).toHaveLength(0);
    ENTRANCES.chunk(ctx(topping(svg, "chicken-breast"), "chicken-breast")).pause(0);
    expect(fx(svg, "glint")).toHaveLength(0);
  });

  it("an export copy (no fx host) never gets an effect node", () => {
    const svg = bowl(false);
    const tl = ENTRANCES.chunk(ctx(topping(svg, "chicken-thigh"), "chicken-thigh")).pause(0);
    for (const p of [0, 0.3, 0.6, 0.9]) {
      tl.progress(p);
      expect(svg.querySelectorAll('[data-part="fx"]')).toHaveLength(0);
    }
  });

  it("no effects under reduced motion or on a leaving copy", () => {
    const svg = bowl(true);
    ENTRANCES.chunk(ctx(topping(svg, "chicken-thigh"), "chicken-thigh", true)).pause(0);
    ENTRANCES.chunk(ctx(topping(svg, "chicken-thigh", true), "chicken-thigh")).pause(0);
    expect(svg.querySelectorAll('[data-part="fx"]')).toHaveLength(0);
  });

  it("a base puffs 3 curls at the rim on contact", () => {
    const svg = bowl(true);
    const layer = el("g", { "data-layer": "floor-0", "data-item": "rice-jasmine" }, [
      el("g", { "data-part": "base" }),
    ]);
    svg.insertBefore(layer, svg.firstChild);
    const tl = ENTRANCES.grain({ ...ctx(layer, "rice-jasmine"), form: "grain", spot: null }).pause(0);
    expect(fx(svg, "puff")[0]?.children).toHaveLength(3);
    tl.progress(1);
    expect(fx(svg, "puff")).toHaveLength(0);
  });

  it("the puff curls stay hidden until the base lands", () => {
    const svg = bowl(true);
    const layer = el("g", { "data-layer": "floor-0", "data-item": "rice-jasmine" }, [
      el("g", { "data-part": "base" }),
    ]);
    svg.insertBefore(layer, svg.firstChild);
    const tl = ENTRANCES.grain({ ...ctx(layer, "rice-jasmine"), form: "grain", spot: null }).pause(0);
    const g = fx(svg, "puff")[0] as SVGGElement;
    const shown = () => Number(getComputedStyle(g).opacity || 1) > 0 && [...g.querySelectorAll<SVGGElement>(":scope > g > g")].some((c) => c.style.opacity !== "0");
    expect(shown()).toBe(false);
    tl.time((tl.labels["land"] ?? 0) - 0.02);
    expect(shown()).toBe(false);
  });

  it("removing a base mid-entrance leaves no puff behind", async () => {
    const svg = bowl(true);
    const layer = el("g", { "data-layer": "floor-0", "data-item": "rice-jasmine", "data-key": "base:rice-jasmine" }, [
      el("g", { "data-part": "base" }),
    ]);
    svg.insertBefore(layer, svg.firstChild);
    const tl = ENTRANCES.grain({ ...ctx(layer, "rice-jasmine"), form: "grain", spot: null });
    play("base:rice-jasmine", tl);
    tl.time(0.1);
    await exit("base:rice-jasmine");
    expect(fx(svg, "puff")).toHaveLength(0);
  });

  it("bowl full: 6 focus lines, then 2 wisps, gone at the end; nothing reduced or exported", () => {
    const svg = bowl(true);
    const tl = bowlFull(svg, false);
    const g = fx(svg, "full")[0];
    expect(g?.querySelectorAll(":scope > path")).toHaveLength(6);
    expect(g?.querySelectorAll(":scope > g")).toHaveLength(2);
    tl?.progress(1);
    expect(fx(svg, "full")).toHaveLength(0);
    expect(bowlFull(svg, true)).toBeNull();
    expect(bowlFull(bowl(false), false)).toBeNull();
  });

  it("a rebuilt entrance replaces its earlier effects instead of stacking them", () => {
    const svg = bowl(true);
    const layer = topping(svg, "chicken-breast");
    ENTRANCES.chunk(ctx(layer, "chicken-breast")).pause(0);
    ENTRANCES.chunk(ctx(layer, "chicken-breast")).pause(0);
    expect(fx(svg, "ticks")).toHaveLength(1);
  });
});
