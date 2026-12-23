// T25: entrances, registry, replay, steam, goo and navigation (spec, Animation choreography and
// Reduced motion; W22; contract C7). jsdom has no SVG geometry, so GSAP writes transforms and
// opacity to inline styles here; these tests check timing, order and end states, not pixels.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BOWL, MOTION_UNIT, RING } from "../../src/art/types";
import type { Bowl, Form } from "../../src/contracts/domain";
import { gsap } from "../../src/motion/gsap";
import {
  ENTRANCES,
  SAUCE_ENTRANCE,
  exit,
  finishAll,
  finishEntrances,
  lastExit,
  masterReplay,
  play,
} from "../../src/motion/registry";
import { gooOn, resetGoo, setGooProbe } from "../../src/motion/goo";
import { startSteam } from "../../src/motion/steam";
import type { EntranceCtx } from "../../src/motion/types";

const SVG = "http://www.w3.org/2000/svg";
const FORMS: Form[] = ["grain", "chunk", "slice", "shred", "round", "floret"];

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

const SPOT = { index: 0, x: 600, y: 330, rot: 30, size: 400 };

// A topping layer as C6 draws it (layers.tsx `Topping`).
function pickLayer(key: string, id: string, layerId: string): SVGGElement {
  return el(
    "g",
    { "data-layer": layerId, "data-key": key, "data-item": id, "data-portion": "regular" },
    [
      el(
        "g",
        { "data-part": "spot", transform: `translate(${String(SPOT.x)} ${String(SPOT.y)})` },
        [
          el("g", { "data-part": "lift" }, [
            el("g", { "data-part": "portion" }, [
              el("g", { "data-part": "pose", transform: `rotate(${String(SPOT.rot)}) scale(1)` }, [
                el("image", { "data-part": "portion-image" }),
              ]),
            ]),
          ]),
        ],
      ),
    ],
  );
}

function sauceLayer(index: number, style: "drizzle" | "dollop"): SVGGElement {
  const parts =
    style === "drizzle"
      ? ["reveal", "hit", "edge", "color", "highlight", "tip"]
      : ["edge", "color", "highlight"];
  return el(
    "g",
    { "data-layer": `sauce-${String(index)}`, "data-key": `sauce:${String(index)}` },
    parts.map((p) =>
      el(p === "highlight" && style === "dollop" ? "ellipse" : p === "tip" ? "g" : "path", {
        "data-part": p,
        ...(p === "color"
          ? style === "drizzle"
            ? { stroke: "#c8321f" }
            : { fill: "#c8321f" }
          : {}),
      }),
    ),
  );
}

function ctx(form: Form, layer: SVGGElement, reduced = false): EntranceCtx {
  return { layer, itemId: "tofu", form, portion: "regular", spot: SPOT, reduced };
}

const portion = (layer: Element) => layer.querySelector('[data-part="portion"]') as SVGElement;
const opacity = (e: Element) => (e as SVGElement).style.opacity;

beforeEach(() => {
  resetGoo();
});

afterEach(() => {
  finishAll();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe("entrances", () => {
  it.each(FORMS)("%s sets its portion down: hidden at the start, at rest at the end", (form) => {
    const layer = pickLayer("protein:tofu", "tofu", "wedge-0");
    const tl = ENTRANCES[form](ctx(form, layer)).pause(0);
    const p = portion(layer);
    // Hidden, or scaled to nothing (the floret pop), until it starts.
    const hidden = opacity(p) === "0" || /scale\(0[,)]/.test(p.style.transform);
    expect(hidden, `${form} portion hidden`).toBe(true);
    tl.progress(1);
    expect(opacity(p)).toBe("1");
    expect(p.style.transform).not.toMatch(/translate\([^)]*[1-9]/);
  });

  it.each(FORMS)("%s lands before it settles, and lasts about a second at most", (form) => {
    const tl = ENTRANCES[form](ctx(form, pickLayer("veg:x", "broccoli", "wedge-1"))).pause();
    const { land, settle, end } = tl.labels;
    expect(land).toBeGreaterThan(0);
    expect(settle).toBeGreaterThan(land ?? 0);
    expect(end).toBeCloseTo(tl.duration(), 6);
    expect(tl.duration()).toBeLessThanOrEqual(1.1);
  });

  it("reduced motion fades the whole layer and leaves its parts alone", () => {
    const layer = pickLayer("protein:tofu", "tofu", "wedge-0");
    const tl = ENTRANCES.chunk(ctx("chunk", layer, true)).pause(0);
    expect(opacity(layer)).toBe("0");
    expect(portion(layer).style.transform).toBe("");
    tl.progress(1);
    expect(opacity(layer)).toBe("1");
  });

  it("a drizzle is revealed by its mask stroke over 1000 ms, with the bottle tip riding the line", () => {
    const layer = sauceLayer(0, "drizzle");
    for (const p of layer.querySelectorAll("path")) {
      Object.assign(p, {
        getTotalLength: () => 600,
        getPointAtLength: (d: number) => ({ x: d, y: 2 * d }),
      });
    }
    const tl = SAUCE_ENTRANCE.drizzle(layer, "#c8321f", false).pause(0);
    // jsdom cannot render a dash offset, so read what the timeline draws instead.
    const drawn = tl
      .getChildren(true, true, false)
      .filter((t) => "drawSVG" in t.vars)
      .flatMap((t) => (t as gsap.core.Tween).targets<Element>())
      .map((e) => e.getAttribute("data-part"));
    expect(drawn).toEqual(["reveal"]);
    expect(tl.labels["land"]).toBe(1);
    const tip = layer.querySelector('[data-part="tip"]') as SVGElement;
    tl.progress(0.5 / tl.duration());
    expect(tip.getAttribute("transform")).toBe("translate(300.0 600.0)");
    expect(opacity(tip)).toBe("1");
    tl.progress(1);
    expect(opacity(tip)).toBe("0");
  });

  it("a drizzle without SVG geometry falls back to a fade", () => {
    const layer = sauceLayer(0, "drizzle");
    const tl = SAUCE_ENTRANCE.drizzle(layer, "#c8321f", false).pause(0);
    expect(opacity(layer)).toBe("0");
    tl.progress(1);
    expect(opacity(layer)).toBe("1");
  });

  it("a dollop drops in and spreads", () => {
    const layer = sauceLayer(1, "dollop");
    const tl = SAUCE_ENTRANCE.dollop(layer, "#c8321f", false).pause(0);
    const color = layer.querySelector('[data-part="color"]') as SVGElement;
    expect(opacity(color)).toBe("0");
    tl.progress(1);
    expect(opacity(color)).toBe("1");
    expect(tl.labels["settle"]).toBeGreaterThan(tl.labels["land"] ?? 0);
  });
});

describe("anime set-downs", () => {
  const D2 = 1 / 12;
  const sy = (e: Element) => {
    const m = /scale\(([-\d.]+)(?:,\s*([-\d.]+))?\)/.exec((e as SVGElement).style.transform);
    return Number(m?.[2] ?? m?.[1] ?? 1);
  };
  const withShadow = (layer: SVGGElement) => {
    const shadow = el("ellipse", { "data-part": "shadow", rx: "20", opacity: "0.2" });
    portion(layer).prepend(shadow);
    return shadow;
  };

  it("a chunk holds one squashed contact drawing at land, then settles to rest", () => {
    const layer = pickLayer("protein:x", "chicken-breast", "wedge-0");
    const tl = ENTRANCES.chunk({ ...ctx("chunk", layer), itemId: "chicken-breast" }).pause();
    const land = tl.labels["land"] ?? 0;
    tl.time(land + D2 / 2);
    expect(sy(portion(layer))).toBeCloseTo(0.96, 3);
    tl.progress(1);
    expect(sy(portion(layer))).toBeCloseTo(1, 3);
  });

  it("a slice never squashes", () => {
    const layer = pickLayer("protein:s", "salmon", "wedge-0");
    const tl = ENTRANCES.slice({ ...ctx("slice", layer), itemId: "salmon" }).pause();
    for (let t = 0; t <= tl.duration(); t += 0.02) {
      tl.time(t);
      expect(portion(layer).style.transform).not.toMatch(/scale\(/);
    }
  });

  it("moves in held drawings: the picture does not change inside a drawing", () => {
    const layer = pickLayer("protein:h", "chicken-breast", "wedge-0");
    const tl = ENTRANCES.chunk({ ...ctx("chunk", layer), itemId: "chicken-breast" }).pause();
    tl.time(0.01);
    const first = portion(layer).style.transform;
    tl.time(0.06);
    expect(portion(layer).style.transform).toBe(first);
  });

  it("soft food jiggles, glossy food glints, eggs do both in exactly 600 ms of tail", () => {
    const tail = (form: Form, itemId: string) => {
      const { settle, end } = ENTRANCES[form]({ ...ctx(form, pickLayer("veg:t", itemId, "wedge-0")), itemId }).pause().labels;
      return (end ?? 0) - (settle ?? 0);
    };
    expect(tail("slice", "eggs")).toBeCloseTo(0.6, 6);
    expect(tail("chunk", "tofu")).toBeCloseTo(0.4, 6);
    expect(tail("chunk", "chicken-thigh")).toBeCloseTo(0.35, 6);
    expect(tail("chunk", "chicken-breast")).toBeCloseTo(0.15, 6);
  });

  it("the contact shadow appears on the contact drawing and keeps its own opacity at rest", () => {
    const layer = pickLayer("protein:sh", "chicken-breast", "wedge-0");
    const shadow = withShadow(layer);
    const tl = ENTRANCES.chunk({ ...ctx("chunk", layer), itemId: "chicken-breast" }).pause(0);
    expect(shadow.style.opacity).toBe("0");
    tl.time((tl.labels["land"] ?? 0) + 0.01);
    expect(Number(shadow.style.opacity)).toBeCloseTo(0.2, 3);
    tl.progress(1);
    expect(shadow.style.opacity).toBe("");
  });

  it("seeks with events suppressed (the video encoder) still draw the move and end at rest", () => {
    const layer = pickLayer("protein:q", "chicken-breast", "wedge-0");
    const tl = ENTRANCES.chunk({ ...ctx("chunk", layer), itemId: "chicken-breast" }).pause(0);
    tl.time(0.2, true);
    const mid = portion(layer).style.transform;
    expect(opacity(portion(layer))).toBe("1");
    tl.time(0.21, true);
    tl.progress(1, true);
    expect(portion(layer).style.transform).not.toBe(mid);
    expect(sy(portion(layer))).toBeCloseTo(1, 3);
    expect(portion(layer).style.transform).not.toMatch(/scale\(1\.04/);
  });

  it("the same pick in the same spot moves the same way; another spot varies", () => {
    const build = (index: number) =>
      ENTRANCES.chunk({ ...ctx("chunk", pickLayer("protein:v", "tofu", "wedge-0")), spot: { ...SPOT, index } })
        .pause()
        .labels["settle"];
    expect(build(2)).toBe(build(2));
    expect(new Set([0, 1, 2, 3, 4].map(build)).size).toBeGreaterThan(1);
  });
});

// The drawn-look design's Motion table: one test per row that changed for the deep bowl.
describe("entrances at the deep bowl's camera", () => {
  const TOPPINGS = FORMS.filter((f) => f !== "grain");
  const u = MOTION_UNIT;

  // A topping as C6 draws it now: the shadow and the front strip lie outside the moving portion.
  function standing(x: number, y = 480): { layer: SVGGElement; spot: EntranceCtx["spot"] } {
    const part = (name: string, attrs: Record<string, string> = {}, kids: Element[] = []) =>
      el("g", { "data-part": name, ...attrs }, kids);
    const pose = part("pose", { transform: "rotate(1.5) scale(1)" }, [el("image")]);
    const layer = el("g", { "data-layer": "wedge-0", "data-item": "corn" }, [
      part("spot", { transform: `translate(${String(x)} ${String(y)})` }, [
        el("ellipse", { "data-part": "shadow", rx: "125", ry: "53", opacity: "0.34" }),
        part("lift", {}, [part("portion", {}, [pose])]),
        el("image", { "data-part": "front" }),
      ]),
    ]);
    return { layer, spot: { index: 0, x, y, rot: 1.5, size: 330 } };
  }

  function enter(form: Form, x = 297) {
    const { layer, spot } = standing(x);
    const tl = ENTRANCES[form]({ ...ctx(form, layer), itemId: "corn", spot }).pause(0);
    const find = (name: string) => layer.querySelector(`[data-part="${name}"]`) as SVGElement;
    return { tl, layer, portion: find("portion"), shadow: find("shadow"), front: find("front") };
  }

  const at = (e: Element) => ({
    x: Number(gsap.getProperty(e, "x")),
    y: Number(gsap.getProperty(e, "y")),
    rotation: Number(gsap.getProperty(e, "rotation")),
    scaleX: Number(gsap.getProperty(e, "scaleX")),
    scaleY: Number(gsap.getProperty(e, "scaleY")),
  });
  const REST = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
  // The seeded start turn (at most 4 degrees either way) is on top of the table's angle.
  const SEEDED = 4;

  /** Every tween of `e` in `tl`, the inner timelines its stepped drivers play included. */
  function tweensOf(tl: gsap.core.Timeline, e: Element): gsap.core.Tween[] {
    const all = tl.getChildren(true, true, false) as gsap.core.Tween[];
    const inner = new Set(all.flatMap((t) => t.targets<unknown>()).filter((t) => t instanceof gsap.core.Timeline));
    return [
      ...all.filter((t) => t.targets<unknown>().includes(e)),
      ...[...inner].flatMap((t) => tweensOf(t, e)),
    ];
  }

  it.each(TOPPINGS)("%s squashes and grows around its resting point", (form) => {
    const { tl, portion } = enter(form);
    const scaled = tweensOf(tl, portion).filter((t) =>
      ["scale", "scaleX", "scaleY", "rotation"].some((k) => k in t.vars),
    );
    expect(scaled.length).toBeGreaterThan(0);
    for (const t of scaled) expect(t.vars["svgOrigin"]).toBe("0 0");
  });

  it.each(TOPPINGS)("%s comes down to a shadow that never moves and appears on contact", (form) => {
    const { tl, layer, portion, shadow, front } = enter(form);
    const land = tl.labels["land"] ?? 0;
    expect(portion.contains(shadow)).toBe(false);
    for (let t = 0; t <= tl.duration(); t += 0.02) {
      tl.time(t);
      expect(shadow.style.transform, `shadow at ${String(t)}`).toBe("");
      // A held drawing shows its picture up to one drawing (1/8 s) early; either is right in there.
      if (t < land + 0.002 && t > land - 1 / 8) continue;
      const shown = t > land ? 1 : 0;
      // The strip of rice in front of the foot closes on contact too: in the air there is no foot.
      expect(Number(front.style.opacity || 1), `front at ${String(t)}`).toBe(shown);
      expect(Number(shadow.style.opacity || 0.34), `shadow at ${String(t)}`).toBeCloseTo(
        shown * 0.34,
        3,
      );
    }
    tl.progress(1);
    expect(shadow.style.opacity).toBe("");
    expect(front.style.opacity).toBe("");
    expect(layer.style.opacity).toBe("");
  });

  it.each([297, 500, 703])("a slice at x %d slides in from 8 u behind its spot, tilted", (x) => {
    const { portion } = enter("slice", x);
    const start = at(portion);
    expect(start.x).toBeCloseTo(0, 3);
    expect(start.y).toBeCloseTo(-8 * u, 1);
    expect(Math.abs(start.rotation + 6)).toBeLessThanOrEqual(SEEDED);
  });

  it("a round tilts in level from the nearer side, from -10 degrees", () => {
    for (const [x, side] of [
      [297, -1],
      [703, 1],
    ] as const) {
      const { tl, portion } = enter("round", x);
      const start = at(portion);
      expect(Math.sign(start.x), `side for x ${String(x)}`).toBe(side);
      expect(start.y).toBeCloseTo(0, 3);
      expect(Math.abs(start.rotation + 10)).toBeLessThanOrEqual(SEEDED);
      tl.time((tl.labels["land"] ?? 0) + 0.01);
      expect(at(portion).rotation).toBeCloseTo(0, 3);
    }
  });

  it("a base rises from 14 u below at 0.94, and never sinks back", () => {
    const base = el("g", { "data-part": "base" });
    const layer = el("g", { "data-layer": "floor-0", "data-item": "quinoa" }, [base]);
    const tl = ENTRANCES.grain({ ...ctx("grain", layer), itemId: "quinoa", spot: null }).pause(0);
    expect(at(base)).toMatchObject({ x: 0, scaleX: 0.94, scaleY: 0.94 });
    expect(at(base).y).toBeCloseTo(14 * u, 1);
    let last = Infinity;
    const heights = new Set<number>();
    for (let t = 0.001; t <= tl.duration(); t += 0.01) {
      tl.time(t);
      const { y } = at(base);
      expect(y).toBeLessThanOrEqual(last);
      last = y;
      heights.add(Math.round(y));
    }
    // The rise has to show: held drawings must not start it all but finished.
    expect(Math.max(...heights)).toBeGreaterThan(6 * u);
    tl.progress(1);
    expect(at(base)).toEqual(REST);
    // It grows around the middle of the food, not of the canvas.
    const grown = tweensOf(tl, base);
    expect(grown.length).toBeGreaterThan(0);
    const [ox, oy] = String(grown[0]?.vars["svgOrigin"]).split(" ").map(Number);
    expect(ox).toBe(BOWL.cx);
    expect(oy).toBeCloseTo(BOWL.rim.cy + 0.1 * BOWL.rim.ry, 3);
  });

  // Potatoes and noodles are bases with a topping's form: they fill the bowl like any other base.
  it.each(FORMS)("a base of form %s rises into the bowl instead of popping in", (form) => {
    const base = el("g", { "data-part": "base" });
    const layer = el("g", { "data-layer": "floor-0", "data-item": "potato-crispy" }, [base]);
    const tl = ENTRANCES[form]({ ...ctx(form, layer), itemId: "potato-crispy", spot: null }).pause(0);
    expect(at(base).y).toBeCloseTo(14 * u, 1);
    expect(opacity(base)).toBe("0");
    tl.progress(1);
    expect(at(base)).toEqual(REST);
    expect(opacity(base)).toBe("1");
  });

  it.each(TOPPINGS)("%s ends exactly where the static bowl draws it", (form) => {
    for (const x of [297, 500, 703]) {
      const { tl, portion } = enter(form, x);
      tl.progress(1);
      expect(at(portion)).toEqual(REST);
      expect(portion.style.opacity).toBe("1");
    }
  });

  it("a dollop falls from above onto its place", () => {
    const layer = sauceLayer(0, "dollop");
    const color = layer.querySelector('[data-part="color"]') as SVGElement;
    Object.assign(color, { getBBox: () => ({ x: 400, y: RING.cy - 30, width: 200, height: 60 }) });
    const tl = SAUCE_ENTRANCE.dollop(layer, "#c8321f", false).pause(0);
    expect(at(color).y).toBeLessThan(0);
    tl.progress(1);
    expect(at(color)).toEqual(REST);
  });
});

describe("registry", () => {
  it("rapid taps: a running set-down jumps to its end, tail included, when the next starts", () => {
    const a = ENTRANCES.chunk(ctx("chunk", pickLayer("protein:a", "tofu", "wedge-0")));
    play("protein:a", a);
    const b = ENTRANCES.floret(ctx("floret", pickLayer("veg:b", "broccoli", "wedge-1")));
    play("veg:b", b);
    expect(a.progress()).toBe(1);
    expect(b.progress()).toBe(0);
  });

  it("a removal, Portion change or step change finishes running set-downs first", () => {
    const a = ENTRANCES.chunk(ctx("chunk", pickLayer("protein:a", "tofu", "wedge-0")));
    play("protein:a", a);
    void exit("veg:other");
    expect(a.progress()).toBe(1);
    const b = ENTRANCES.chunk(ctx("chunk", pickLayer("protein:b", "tofu", "wedge-1")));
    play("protein:b", b);
    finishEntrances();
    expect(b.progress()).toBe(1);
  });

  it("other motion (cards, meter, reflow) is not jumped by a new pick", () => {
    const card = ENTRANCES.chunk(ctx("chunk", pickLayer("protein:c", "tofu", "wedge-0")));
    play("card:tofu", card);
    play("protein:d", ENTRANCES.chunk(ctx("chunk", pickLayer("protein:d", "tofu", "wedge-1"))));
    expect(card.progress()).toBe(0);
  });

  it("replaying the same key finishes the earlier timeline", () => {
    const first = SAUCE_ENTRANCE.dollop(sauceLayer(0, "dollop"), "#c8321f", false);
    play("sauce:0", first);
    play("sauce:0", SAUCE_ENTRANCE.dollop(sauceLayer(0, "dollop"), "#c8321f", false));
    expect(first.progress()).toBe(1);
  });

  it("exit reverses the entrance on the leaving layer at 1.5x, then fades it, then resolves", async () => {
    const root = el("svg");
    document.body.appendChild(root);
    const live = pickLayer("protein:tofu", "tofu", "wedge-0");
    root.appendChild(live);
    const tl = ENTRANCES.chunk(ctx("chunk", live));
    play("protein:tofu", tl);
    tl.progress(1);
    // T24 renders the removed pick again as `<key>:out`.
    live.remove();
    const out = pickLayer("protein:tofu:out", "tofu", "wedge-0");
    root.appendChild(out);
    const done = exit("protein:tofu");
    let resolved = false;
    void done.then(() => {
      resolved = true;
    });
    finishAll();
    await done;
    expect(resolved).toBe(true);
    expect(opacity(out)).toBe("0");
  });

  it("exit plays back only the move (to settle) at 1.5x, plus the fade", () => {
    const root = el("svg");
    document.body.appendChild(root);
    const live = pickLayer("veg:corn", "corn", "wedge-0");
    root.appendChild(live);
    const entrance = ENTRANCES.round(ctx("round", live));
    play("veg:corn", entrance);
    entrance.progress(1);
    live.remove();
    root.appendChild(pickLayer("veg:corn:out", "corn", "wedge-0"));
    const spy = vi.spyOn(console, "warn");
    void exit("veg:corn");
    const exiting = lastExit();
    expect(exiting?.duration()).toBeCloseTo((entrance.labels["settle"] ?? 0) / 1.5 + 0.15, 2);
    expect(spy).not.toHaveBeenCalled();
  });

  it("exit of a pick that was never played rebuilds its entrance from the DOM", () => {
    const root = el("svg");
    document.body.appendChild(root);
    root.appendChild(pickLayer("base:quinoa:out", "quinoa", "floor-0"));
    void exit("base:quinoa");
    expect(lastExit()?.duration()).toBeGreaterThan(0.3);
  });

  it("exit resolves at once when nothing is drawn", async () => {
    await expect(exit("veg:nothing")).resolves.toBeUndefined();
  });
});

describe("masterReplay", () => {
  const bowl: Bowl = {
    base: [{ id: "quinoa", portion: "regular" }],
    protein: [{ id: "tofu", portion: "extra" }],
    veg: [
      { id: "broccoli", portion: "regular" },
      { id: "corn", portion: "regular" },
      { id: "carrot", portion: "regular" },
      { id: "avocado", portion: "regular" },
      { id: "edamame", portion: "regular" },
    ],
    sauces: [["s-mayo"], ["s-soy"]],
  };

  function scene(): SVGSVGElement {
    const root = el("svg");
    root.appendChild(pickLayer("base:quinoa", "quinoa", "floor-0"));
    bowl.protein.concat(bowl.veg).forEach((p, i) => {
      root.appendChild(
        pickLayer(`${i === 0 ? "protein" : "veg"}:${p.id}`, p.id, `wedge-${String(i)}`),
      );
    });
    root.appendChild(sauceLayer(0, "drizzle"));
    root.appendChild(sauceLayer(1, "dollop"));
    document.body.appendChild(root);
    return root;
  }

  it("plays bases, then wedges in order, then sauces, within 4 s", () => {
    const root = scene();
    const tl = masterReplay(root, bowl, { maxSeconds: 4, reduced: false }).pause();
    expect(tl.duration()).toBeLessThanOrEqual(4);
    expect(tl.duration()).toBeGreaterThan(2);
    const starts = tl.getChildren(false).map((c) => c.startTime());
    expect(starts).toEqual([...starts].sort((x, y) => x - y));
    expect(starts.length).toBe(1 + 6 + 2);
  });

  it("starts with the bowl empty and ends with it whole", () => {
    const root = scene();
    const tl = masterReplay(root, bowl, { maxSeconds: 4, reduced: false }).pause(0);
    const pile = root.querySelector('[data-layer="wedge-5"] [data-part="portion"]') as SVGElement;
    expect(opacity(pile)).toBe("0");
    tl.progress(1);
    expect(opacity(pile)).toBe("1");
  });

  it("under reduced motion jumps to the end", () => {
    const root = scene();
    const tl = masterReplay(root, bowl, { maxSeconds: 4, reduced: true });
    expect(tl.progress()).toBe(1);
    expect(opacity(root.querySelector('[data-layer="wedge-0"]') as Element)).toBe("1");
  });

  it("is finished by finishAll (navigation)", () => {
    const tl = masterReplay(scene(), bowl, { maxSeconds: 4, reduced: false });
    finishAll();
    expect(tl.progress()).toBe(1);
  });

  it("takes goo off the sauces while it plays and puts it back after", () => {
    vi.stubGlobal("navigator", { hardwareConcurrency: 8 });
    const root = scene();
    const sauce = root.querySelector<SVGGElement>('[data-layer="sauce-0"]') as SVGGElement;
    setGooProbe(() => undefined);
    play("sauce:0", SAUCE_ENTRANCE.dollop(sauce, "#c8321f", false));
    finishAll();
    expect(gooOn(sauce)).toBe(true);
    const tl = masterReplay(root, bowl, { maxSeconds: 4, reduced: false });
    expect(gooOn(sauce)).toBe(false);
    tl.progress(1);
    expect(gooOn(sauce)).toBe(true);
  });
});

describe("goo", () => {
  function drawn(): SVGGElement {
    const root = el("svg");
    const layer = sauceLayer(0, "dollop");
    root.appendChild(el("g", { "data-part": "stage" }, [layer]));
    document.body.appendChild(root);
    play("sauce:0", SAUCE_ENTRANCE.dollop(layer, "#c8321f", false));
    finishAll();
    return layer;
  }

  it("never goes on a drizzle: it would erase the fine line and the shines", () => {
    vi.stubGlobal("navigator", { hardwareConcurrency: 8 });
    setGooProbe(() => undefined);
    const root = el("svg");
    const layer = sauceLayer(0, "drizzle");
    root.appendChild(el("g", { "data-part": "stage" }, [layer]));
    document.body.appendChild(root);
    play("sauce:0", SAUCE_ENTRANCE.drizzle(layer, "#c8321f", false));
    finishAll();
    expect(gooOn(layer)).toBe(false);
  });

  it("is set in one step on the static layer after the draw, with its filter in the svg", () => {
    vi.stubGlobal("navigator", { hardwareConcurrency: 8 });
    setGooProbe(() => undefined);
    const layer = drawn();
    expect(gooOn(layer)).toBe(true);
    const id = /url\(#(.+)\)/.exec(layer.getAttribute("filter") ?? "")?.[1] ?? "";
    expect(layer.ownerSVGElement?.querySelector(`filter[id="${id}"]`)).toBeTruthy();
  });

  it("is skipped on 4 cores or fewer", () => {
    vi.stubGlobal("navigator", { hardwareConcurrency: 4 });
    expect(gooOn(drawn())).toBe(false);
  });

  it("is skipped under reduced motion", () => {
    vi.stubGlobal("navigator", { hardwareConcurrency: 8 });
    document.documentElement.dataset["reducedMotion"] = "true";
    try {
      expect(gooOn(drawn())).toBe(false);
    } finally {
      delete document.documentElement.dataset["reducedMotion"];
    }
  });

  it("is dropped for the session when its apply frame runs over 25 ms", () => {
    vi.stubGlobal("navigator", { hardwareConcurrency: 8 });
    let report: (ms: number) => void = () => undefined;
    setGooProbe((cb) => {
      report = cb;
    });
    const layer = drawn();
    expect(gooOn(layer)).toBe(true);
    report(31);
    expect(gooOn(layer)).toBe(false);
    play("sauce:0", SAUCE_ENTRANCE.dollop(layer, "#c8321f", false));
    finishAll();
    expect(gooOn(layer)).toBe(false);
  });

  it("comes off before a redraw and while an ancestor animates", () => {
    vi.stubGlobal("navigator", { hardwareConcurrency: 8 });
    setGooProbe(() => undefined);
    const layer = drawn();
    const redraw = SAUCE_ENTRANCE.dollop(layer, "#c8321f", false);
    expect(gooOn(layer)).toBe(false);
    redraw.progress(1);
    play("sauce:0", SAUCE_ENTRANCE.dollop(layer, "#c8321f", false));
    finishAll();
    expect(gooOn(layer)).toBe(true);
    const stage = layer.parentElement as Element;
    const wobble = ENTRANCES.chunk(ctx("chunk", pickLayer("x:y", "tofu", "wedge-0")));
    wobble.to(stage, { rotation: 3, duration: 0.4 }, 0);
    play("bowl:wobble", wobble);
    expect(gooOn(layer)).toBe(false);
    wobble.progress(1);
    expect(gooOn(layer)).toBe(true);
  });
});

describe("steam", () => {
  const steam = () => el("g", { "data-layer": "steam" }, [el("path"), el("path"), el("path")]);

  it("loops forever", () => {
    const tl = startSteam(steam(), false);
    expect(tl?.repeat()).toBe(-1);
    expect(tl?.duration()).toBeGreaterThan(2);
    tl?.kill();
  });

  it("is off under reduced motion", () => {
    expect(startSteam(steam(), true)).toBeNull();
  });
});

describe("navigation", () => {
  it("Back (popstate) finishes everything", () => {
    const tl = ENTRANCES.slice(ctx("slice", pickLayer("protein:s", "salmon", "wedge-0")));
    play("protein:s", tl);
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(tl.progress()).toBe(1);
  });
});
