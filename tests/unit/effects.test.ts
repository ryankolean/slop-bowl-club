// T60: the effects layer (design section 3). Effects play only in a live bowl (its svg has a
// `data-fx-host` group), never in an export copy, under reduced motion or on a leaving copy, and
// every effect node is gone once its beat ends.
import { afterEach, describe, expect, it } from "vitest";
import { VECTOR_BOWL } from "../../src/art/geometry";
import { BOWL, MOTION_UNIT } from "../../src/art/types";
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

  // The drawn-look design's Motion table, Effects row.
  const numbers = (s: string | null) => (s?.match(/-?[\d.]+/g) ?? []).map(Number);
  const lines = (g: Element | undefined) =>
    [...(g?.querySelectorAll(":scope > path") ?? [])].map((p) => numbers(p.getAttribute("d")));
  /** 1 on the inner rim's ellipse, more outside it. */
  const onRim = (x: number, y: number) =>
    Math.hypot((x - BOWL.cx) / BOWL.rim.rx, (y - BOWL.rim.cy) / BOWL.rim.ry);

  const LIP = VECTOR_BOWL.rim;
  /** How far a point is from the lip's outer edge, and on which side. */
  const fromLip = (x: number, y: number) => ({
    outside: Math.hypot((x - LIP.cx) / LIP.rx, (y - LIP.cy) / LIP.ry) > 1,
    d: Math.min(
      ...Array.from({ length: 720 }, (_, i) => {
        const a = (i * Math.PI) / 360;
        return Math.hypot(x - LIP.cx - LIP.rx * Math.cos(a), y - LIP.cy - LIP.ry * Math.sin(a));
      }),
    ),
  });

  it("contact ticks fan out along the front of the foot, whatever side the spot is on", () => {
    const svg = bowl(true);
    for (const x of [297, 703]) {
      const layer = topping(svg, "chicken-breast");
      layer.querySelector('[data-part="spot"]')?.setAttribute("transform", `translate(${String(x)} 470)`);
      // A portion 300 wide: its shadow's rx is 0.38 of that, and its foot ends at the spot.
      const shadow = layer.querySelector('[data-part="shadow"]');
      shadow?.setAttribute("rx", "114");
      shadow?.setAttribute("ry", "48");
      ENTRANCES.chunk(ctx(layer, "chicken-breast")).pause(0);
      const drawn = lines(fx(layer, "ticks")[0]);
      expect(drawn).toHaveLength(4);
      for (const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] of drawn) {
        expect(y1, "points to the front").toBeGreaterThan(y0);
        expect(y0, "starts by the foot").toBeGreaterThan(-48);
        expect(Math.abs(x0), "within the portion").toBeLessThan(150);
        expect(Math.hypot(x1 - x0, y1 - y0)).toBeCloseTo(5 * MOTION_UNIT, 0);
      }
      const xs = drawn.map((l) => l[0] ?? 0);
      expect(xs.reduce((a, b) => a + b, 0), "evenly to both sides").toBeCloseTo(0, 0);
    }
  });

  it("contact ticks show nothing before contact, not even the dots of their round caps", () => {
    const svg = bowl(true);
    const layer = topping(svg, "chicken-breast");
    const tl = ENTRANCES.chunk(ctx(layer, "chicken-breast")).pause(0);
    const g = fx(layer, "ticks")[0] as SVGGElement;
    const land = tl.labels["land"] ?? 0;
    expect(g.style.opacity).toBe("0");
    tl.time(land - 0.02);
    expect(g.style.opacity).toBe("0");
    tl.time(land + 0.04);
    expect(g.style.opacity).toBe("1");
  });

  it("the glint sits on the upper left of the food, not at its foot", () => {
    const svg = bowl(true);
    const layer = topping(svg, "chicken-thigh");
    layer.querySelector('[data-part="shadow"]')?.setAttribute("rx", "114");
    const img = layer.querySelector("image");
    for (const [k, v] of Object.entries({ "data-part": "portion-image", width: "300", height: "200" }))
      img?.setAttribute(k, v);
    ENTRANCES.chunk(ctx(layer, "chicken-thigh")).pause(0);
    const [x = 0, y = 0] = numbers(fx(svg, "glint")[0]?.firstElementChild?.getAttribute("transform") ?? null);
    expect(x).toBeLessThan(-30);
    expect(x).toBeGreaterThan(-150);
    expect(y).toBeLessThan(-100);
    expect(y).toBeGreaterThan(-200);
  });

  it("bowl full lines follow the rim's ellipse, just outside the lip, and the wisps rise from the back", () => {
    const svg = bowl(true);
    bowlFull(svg, false);
    const g = fx(svg, "full")[0];
    const drawn = lines(g);
    expect(drawn).toHaveLength(6);
    // Off the lip's outer edge, which is not the inner rim scaled: the lip is as thick front and back.
    for (const [x = 0, y = 0] of drawn) {
      const { d, outside } = fromLip(x, y);
      expect(outside).toBe(true);
      expect(d).toBeGreaterThan(1.2 * MOTION_UNIT);
      expect(d).toBeLessThan(3 * MOTION_UNIT);
    }
    for (const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] of drawn) {
      expect(onRim(x1, y1)).toBeGreaterThan(onRim(x0, y0));
      expect(Math.hypot(x1 - x0, y1 - y0)).toBeCloseTo(8 * MOTION_UNIT, 0);
    }
    for (const w of g?.querySelectorAll(":scope > g") ?? []) {
      const [x = 0, y = 0] = numbers(w.getAttribute("transform"));
      expect(onRim(x, y)).toBeLessThan(1);
      expect(y).toBeLessThan(BOWL.rim.cy - BOWL.rim.ry / 2);
    }
  });

  it("the base's puff rises along the back of the rim's ellipse", () => {
    const svg = bowl(true);
    const layer = el("g", { "data-layer": "floor-0", "data-item": "rice-jasmine" }, [
      el("g", { "data-part": "base" }),
    ]);
    svg.insertBefore(layer, svg.firstChild);
    ENTRANCES.grain({ ...ctx(layer, "rice-jasmine"), form: "grain", spot: null }).pause(0);
    const curls = [...(fx(svg, "puff")[0]?.children ?? [])].map((c) =>
      numbers(c.getAttribute("transform")),
    );
    expect(curls).toHaveLength(3);
    for (const [x = 0, y = 0] of curls) {
      expect(onRim(x, y)).toBeGreaterThan(0.85);
      expect(onRim(x, y)).toBeLessThanOrEqual(1);
      expect(y).toBeLessThan(BOWL.rim.cy);
    }
  });

  it("a rebuilt entrance replaces its earlier effects instead of stacking them", () => {
    const svg = bowl(true);
    const layer = topping(svg, "chicken-breast");
    ENTRANCES.chunk(ctx(layer, "chicken-breast")).pause(0);
    ENTRANCES.chunk(ctx(layer, "chicken-breast")).pause(0);
    expect(fx(svg, "ticks")).toHaveLength(1);
  });
});
