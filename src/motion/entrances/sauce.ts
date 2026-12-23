// The sauce pours (brand guide section 6, Saucing the bowl; C7): one entrance per look, read from the
// layer's `data-look`. Thick sauce is squeezed along its line or spooned on in layers, medium spreads over
// the brow and then drips, thin runs down fast and pools.
// A pour is one function of time, drawn by one tween, so a video frame that jumps to a moment shows what the
// page showed then. It moves the drawn parts, and what it needs besides (masks, a stream, a copy of each
// drip) exists only while it runs: at its end the layer is again exactly what the static bowl draws.
import type { SauceLook } from "../../lib/sauceLook.ts";
import { gsap } from "../gsap.ts";
import { REDUCED_FADE_SECONDS } from "../types.ts";
import type { SauceEntranceFn, SauceStyle } from "../types.ts";
import { remember, seal } from "./shared.ts";

/** How long each look's pour takes. */
export const POUR_SECONDS: Record<SauceLook, number> = {
  zigzag: 0.64,
  mound: 0.64,
  blanket: 0.68,
  glaze: 0.68,
  wet: 0.6,
};
/** A layer that names no look has no parts to pour: it fades. */
const FALLBACK_FADE = 0.3;

const SVG_NS = "http://www.w3.org/2000/svg";

type Pt = readonly [number, number];
type Attrs = Record<string, string | number>;

const n = (v: number) => String(Math.round(v * 1000) / 1000);

function el(tag: string, attrs: Attrs, kids: readonly Element[] = []): SVGElement {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, typeof v === "number" ? n(v) : v);
  e.append(...kids);
  return e;
}

// --- time

type Ease = (p: number) => number;
const LINEAR: Ease = (p) => p;
const IN: Ease = gsap.parseEase("power2.in");
const OUT: Ease = gsap.parseEase("power2.out");
const FAST_OUT: Ease = gsap.parseEase("power3.out");
const IN_OUT: Ease = gsap.parseEase("sine.inOut");

/** How far a beat that starts at `from` and takes `seconds` has come, 0 to 1. */
const beat = (t: number, from: number, seconds: number, ease: Ease = LINEAR): number =>
  ease(Math.max(0, Math.min(1, (t - from) / seconds)));

/** A value that passes through `[time, value]` keys. */
function through(t: number, ...keys: readonly Pt[]): number {
  let value = keys[0]?.[1] ?? 0;
  for (let i = 1; i < keys.length; i++) {
    const [t0, v0] = keys[i - 1] ?? [0, 0];
    const [t1, v1] = keys[i] ?? [0, 0];
    if (t > t0) value = v0 + (v1 - v0) * beat(t, t0, t1 - t0, IN_OUT);
  }
  return value;
}

const mix = (a: number, b: number, p: number) => a + (b - a) * p;

// --- the drawn sauce while it is poured

const scaled = ([x, y]: Pt, sx: number, sy: number, dy = 0) =>
  `translate(${n(x)} ${n(y + dy)}) scale(${n(sx)} ${n(sy)}) translate(${n(-x)} ${n(-y)})`;

/**
 * What a pour changes on the drawn sauce, and how to undo it. React owns those elements and may redraw one
 * under a running pour, so only what the pour itself wrote is ever taken back.
 */
class Rig {
  readonly parts: readonly SVGElement[];
  private readonly moved = new Map<Element, { rest: string | null; last: string }>();
  private readonly faded = new Set<SVGElement>();
  private readonly masks: { part: Element; ref: string }[] = [];
  private readonly extra: { node: Element; put: () => void }[] = [];
  private up = false;
  private over = false;

  constructor(
    private readonly layer: SVGGElement,
    readonly sauce: SVGElement,
  ) {
    this.parts = Array.from(sauce.children).filter((c) => c instanceof SVGElement);
  }

  named(name: string): SVGElement[] {
    return this.parts.filter((p) => p.getAttribute("data-part") === name);
  }

  move(part: Element, by: string): void {
    const was = this.moved.get(part) ?? { rest: part.getAttribute("transform"), last: "" };
    was.last = was.rest === null ? by : `${by} ${was.rest}`;
    part.setAttribute("transform", was.last);
    this.moved.set(part, was);
  }

  /** To a share of the opacity it is drawn with, which the style would otherwise override. */
  fade(part: SVGElement, share: number): void {
    part.style.opacity = n(share * Number(part.getAttribute("opacity") ?? 1));
    this.faded.add(part);
  }

  /** Shows only what `shapes` cover of `part`. In the part's own frame, so it moves along with it. */
  mask(parts: readonly Element[], shapes: readonly Element[]): void {
    const id = `sauce-pour-${String(++masks)}`;
    const area = { x: -300, y: -300, width: 600, height: 500 };
    const mask = el("mask", { id, maskUnits: "userSpaceOnUse", ...area }, shapes);
    this.add(el("defs", { "data-pour": "" }, [mask]), () => this.sauce);
    for (const part of parts) this.masks.push({ part, ref: `url(#${id})` });
  }

  /** Adds a node for as long as the pour runs: on top of `parent`, or right above `after`. */
  add(node: Element, parent: () => Element, after?: Element): void {
    const put = () => {
      if (after) after.after(node);
      else parent().append(node);
    };
    this.extra.push({ node, put });
  }

  /** On top of the whole sauce, in its frame, but outside it: it is no part of the sauce's own size. */
  above(node: Element): void {
    const frame = el("g", { "data-pour": "", "pointer-events": "none" }, [node]);
    const at = this.sauce.getAttribute("transform");
    if (at) frame.setAttribute("transform", at);
    this.add(frame, () => this.layer);
  }

  start(): void {
    if (this.up || this.over) return;
    this.up = true;
    for (const { put } of this.extra) put();
    for (const { part, ref } of this.masks) part.setAttribute("mask", ref);
  }

  /** Back to the static drawing. */
  rest(): void {
    if (!this.up) return;
    this.up = false;
    for (const { node } of this.extra) node.remove();
    for (const { part, ref } of this.masks) {
      if (part.getAttribute("mask") === ref) part.removeAttribute("mask");
    }
    for (const [part, { rest, last }] of this.moved) {
      if (part.getAttribute("transform") !== last) continue;
      if (rest === null) part.removeAttribute("transform");
      else part.setAttribute("transform", rest);
    }
    this.moved.clear();
    for (const part of this.faded) {
      part.style.opacity = "";
      if (!part.getAttribute("style")) part.removeAttribute("style");
    }
    this.faded.clear();
  }

  /** A newer pour has the layer: this one never touches it again. */
  end(): void {
    this.rest();
    this.over = true;
  }

  get ended(): boolean {
    return this.over;
  }
}

let masks = 0;
const pouring = new WeakMap<Element, Rig>();

// --- things that pour

/** A white mask line that is drawn on from its start; its round end is the front of the sauce. */
function flow(points: readonly Pt[], width: number): { node: SVGElement; to: (p: number) => void } {
  const node = el("path", {
    d: `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}`,
    fill: "none",
    stroke: "white",
    "stroke-width": width,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    pathLength: 1,
    "stroke-dasharray": "1 2",
  });
  return {
    node,
    to: (p) => {
      // A line of no length still draws its round end.
      node.setAttribute("opacity", p > 0 ? "1" : "0");
      node.setAttribute("stroke-dashoffset", n(1 - p));
    },
  };
}

/** A white mask oval that grows from its middle, or from `from`. */
function spread([cx, cy]: Pt, rx: number, ry: number, from: Pt = [cx, cy]) {
  const node = el("ellipse", { cx, cy, rx, ry, fill: "white" });
  return {
    node,
    to: (sx: number, sy = sx) => {
      node.setAttribute("transform", scaled(from, sx, sy));
    },
  };
}

const FALL = 0.06;
const STREAM = 1100;

/**
 * The sauce on its way down, as wide as `r` on either side. It reaches the food after `FALL`, stays where
 * the sauce is landing, and from `stop` its tail falls in.
 */
function stream(rig: Rig, r: number, stop: number): (t: number, at: Pt) => void {
  const paint = rig.named("body")[0] ?? rig.named("pool")[0];
  const flat = Array.from(paint?.children ?? []);
  const fill = (e: Element | undefined) => e?.getAttribute("fill") ?? "none";
  // Of a thin sauce's films the rim is the one dark enough to see alone.
  const clear = rig.sauce.getAttribute("data-look") === "wet";
  const rim = flat.find((e) => Number(e.getAttribute("opacity") ?? 1) > 0.75);
  const strand = (w: number, end: number) =>
    `M${n(-w * 0.7)} ${n(-STREAM)}L${n(-w)} ${n(end - w)}A${n(w)} ${n(w)} 0 0 0 ${n(w)} ${n(end - w)}L${n(w * 0.7)} ${n(-STREAM)}Z`;
  const node = el(
    "g",
    {},
    clear
      ? [el("path", { d: strand(r, r), fill: fill(rim), opacity: 0.8 })]
      : [
          el("path", { d: strand(r + 3.4, r + 3.4), fill: fill(flat[0]) }),
          el("path", { d: strand(r, r), fill: fill(flat[1]) }),
          el("path", {
            d: strand(r * 0.7, r * 0.6),
            fill: fill(flat[2]),
            transform: `translate(${n(-r * 0.25)} 0)`,
          }),
        ],
  );
  rig.above(node);
  return (t, [x, y]) => {
    const tail = beat(t, stop, 0.09, IN);
    const drop = STREAM * 0.6 * (1 - beat(t, 0, FALL));
    node.setAttribute("opacity", t > 0 && tail < 1 ? "1" : "0");
    node.setAttribute(
      "transform",
      `translate(${n(x)} ${n(y - drop)}) scale(${n(1 - 0.4 * tail)} ${n(1 - tail)})`,
    );
  };
}

type Pose = (t: number) => void;

// Below, places are in the sauce's own frame, as scripts/art/sauce-shapes.mjs draws it: from the point its
// topping rests on, up is negative.

// --- thick, squeezed

/** The line the bottle follows: the turns the shape was drawn with, rounded off the same way. */
const SQUEEZE: readonly Pt[] = (() => {
  const turns: readonly Pt[] = [
    [-167, -34],
    [-129, -152],
    [-93, -22],
    [-53, -168],
    [-13, -12],
    [25, -164],
    [67, -24],
    [101, -134],
    [131, -60],
  ];
  const pts = turns.flatMap(([x, y], i): Pt[] => {
    if (i === 0 || i === turns.length - 1) return [[x, y]];
    const side = y + (i % 2 ? 5 : -5);
    return [
      [x - 9, side],
      [x, y],
      [x + 9, side],
    ];
  });
  const at = (i: number): Pt => pts[Math.max(0, Math.min(pts.length - 1, i))] ?? [0, 0];
  const line = pts.slice(1).flatMap((_, i): Pt[] => {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return [0, 0.25, 0.5, 0.75].map((s): Pt => {
      const curve = (j: 0 | 1) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * s +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * s * s +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * s * s * s);
      return [curve(0), curve(1)];
    });
  });
  return [...line, at(pts.length - 1)];
})();

/** Each point's share of the line's length. */
const ALONG: readonly number[] = (() => {
  let sum = 0;
  const run = SQUEEZE.map(([x, y], i) => {
    const [px, py] = SQUEEZE[i - 1] ?? [x, y];
    return (sum += Math.hypot(x - px, y - py));
  });
  return run.map((v) => v / sum);
})();

function squeezed(p: number): Pt {
  const i = Math.max(
    1,
    ALONG.findIndex((v) => v >= p),
  );
  const [a, b] = [SQUEEZE[i - 1] ?? [0, 0], SQUEEZE[i] ?? [0, 0]];
  const [from, to] = [ALONG[i - 1] ?? 0, ALONG[i] ?? 1];
  const k = to > from ? (p - from) / (to - from) : 1;
  return [mix(a[0], b[0], k), mix(a[1], b[1], k)];
}

/** Squeezed out along its line, a bead swelling at each low turn; the stack then sinks into itself. */
function zigzag(rig: Rig): Pose {
  const [from, seconds] = [FALL, 0.42];
  const line = flow(SQUEEZE, 48);
  const beads = [
    { at: [-93, -14] as const, turn: 2 },
    { at: [-13, -4] as const, turn: 4 },
    { at: [67, -17] as const, turn: 6 },
  ].map(({ at, turn }) => {
    // Three points a turn, four steps between them.
    const passed = ALONG[(1 + (turn - 1) * 3 + 1) * 4] ?? 1;
    return { ...spread(at, 29, 30), from: from + seconds * passed };
  });
  const hang = flow(
    [
      [-13, -4],
      [-12, 22],
      [-13, 40],
    ],
    44,
  );
  rig.mask(rig.parts, [line.node, ...beads.map((b) => b.node), hang.node]);
  const falling = stream(rig, 13, from + seconds);
  return (t) => {
    const p = beat(t, from, seconds);
    line.to(p);
    for (const b of beads) b.to(beat(t, b.from, 0.12, OUT));
    hang.to(beat(t, (beads[1]?.from ?? 0) + 0.06, 0.26, IN_OUT));
    falling(t, squeezed(p));
    const tall = through(t, [0.4, 1.07], [0.54, 0.975], [0.64, 1]);
    for (const part of rig.parts) rig.move(part, scaled([0, 0], 1, tall));
  };
}

// --- thick, spooned

/** Each layer drops, squashes as it lands and presses the ones below; the spoon pulls the peak up last. */
function mound(rig: Rig): Pose {
  const tiers = rig.named("body");
  const shine = rig.named("highlight");
  const feet: readonly number[] = [18, -16, -56];
  const land: readonly number[] = [0.1, 0.23, 0.36];
  /** Off the spoon it is a lump, narrower than the layer it flattens into. */
  const slim: readonly number[] = [0.36, 0.5, 0.75];
  return (t) => {
    // What a landing does to every layer already down.
    const press = through(
      t,
      [0.23, 1],
      [0.27, 0.93],
      [0.36, 1],
      [0.4, 0.94],
      [0.5, 1.015],
      [0.64, 1],
    );
    tiers.forEach((tier, i) => {
      const down = land[i] ?? 0;
      const foot = feet[i] ?? 0;
      const fall = beat(t, down - 0.1, 0.1, IN);
      const last = i === tiers.length - 1;
      const tall = through(
        t,
        [down - 0.1, 1.45],
        [down, 1.3],
        [down + 0.05, 0.74],
        [down + 0.13, last ? 1.24 : 1.03],
        [down + (last ? 0.22 : 0.18), last ? 0.95 : 1],
        [0.64, 1],
      );
      const wide = through(
        t,
        [down - 0.1, slim[i] ?? 1],
        [down, (slim[i] ?? 1) + 0.16],
        [down + 0.05, 1.12],
        [down + 0.13, last ? 0.95 : 0.99],
        [down + 0.2, 1],
      );
      // The layers below give way under this one, so its own foot sinks with them.
      const sink = down < t ? (foot - 18) * (press - 1) : 0;
      rig.move(
        tier,
        scaled([0, foot], wide, tall * (down < t ? press : 1), sink - 130 * (1 - fall)),
      );
      rig.fade(tier, beat(t, down - 0.1, 0.04));
    });
    for (const part of shine) rig.fade(part, beat(t, 0.5, 0.12));
  };
}

// --- medium

/** Where a draped sauce's drips start showing below its brow. */
const HEM = -100;
/** Each drip: its middle, its lowest point, the brow's edge above it, and when it lets go. */
const DRIPS = [
  { x: -119, tip: 0, edge: -44, r: 18, from: 0.3, seconds: 0.26 },
  { x: -69, tip: 9, edge: -80, r: 22, from: 0.2, seconds: 0.3 },
  { x: -13, tip: -18, edge: -78, r: 18, from: 0.24, seconds: 0.3 },
  { x: 33, tip: 12, edge: -80, r: 21, from: 0.22, seconds: 0.32 },
  { x: 89, tip: -28, edge: -62, r: 16, from: 0.32, seconds: 0.26 },
] as const;
/** The gaps between them. */
const GAPS: readonly number[] = [-250, -94, -41, 10, 61, 250];

/** Where the stream meets the food, spreads and leaves it, for a pool to either side. */
const POOLS = {
  left: {
    neck: [
      [-69, -30],
      [-69, 20],
      [-69, 86],
    ],
    feeds: 1,
    at: [-69, 88],
    middle: [-52, 88],
    rx: 170,
    ry: 56,
  },
  right: {
    neck: [
      [34, -30],
      [37, 20],
      [41, 82],
    ],
    feeds: 3,
    at: [41, 84],
    middle: [62, 84],
    rx: 165,
    ry: 54,
  },
} as const satisfies Record<
  string,
  { neck: readonly Pt[]; feeds: number; at: Pt; middle: Pt; rx: number; ry: number }
>;

const poolOf = (rig: Rig) => rig.sauce.getAttribute("data-pool");

/** Spreads from where it lands, the drips let go of the edge one by one, and one runs on into a pool. */
function draped(rig: Rig): Pose {
  const side = poolOf(rig) === "right" ? "right" : "left";
  const body = rig.named("body");
  const pool = rig.named("pool");
  const drips = rig.named("drips");
  const top: Pt = [-10, -140];

  // Each drip is a copy of all of them, seen through its own column below the hem and let down from behind it.
  const column = (i: number) => {
    const x = GAPS[i] ?? 0;
    const id = `sauce-pour-${String(++masks)}`;
    const width = (GAPS[i + 1] ?? 0) - x;
    const window = el("rect", { x, y: HEM - 16, width, height: 240 });
    const clip = el("clipPath", { id, clipPathUnits: "userSpaceOnUse" }, [window]);
    const copy = drips.map((all) => {
      const c = all.cloneNode(true) as SVGElement;
      c.removeAttribute("data-part");
      return c;
    });
    const node = el("g", { "data-pour": "", "data-part": "drips", "clip-path": `url(#${id})` }, [
      el("defs", {}, [clip]),
      ...copy,
    ]);
    return {
      node,
      /** Lets it down to `y` above its place, showing nothing over `top`, measured from the hem. */
      to: (shown: boolean, y: number, top: number) => {
        node.setAttribute("opacity", shown ? "1" : "0");
        for (const c of copy) c.setAttribute("transform", `translate(0 ${n(y)})`);
        window.setAttribute("transform", `translate(0 ${n(top)})`);
      },
    };
  };
  const { neck, feeds, at, middle, rx, ry } = POOLS[side];
  const falling = DRIPS.map((drip, i) => ({ ...drip, ...column(i) }));
  // The bead of the drip that feeds the pool, going on ahead of the stream.
  const lead = pool.length ? column(feeds) : null;
  // Last first, since each goes right above the drawn drips.
  for (const f of [...(lead ? [lead] : []), ...[...falling].reverse()])
    rig.add(f.node, () => rig.sauce, drips[0]);

  // The stream into the pool: its own copy, since the drawn pool grows and would stretch it.
  const necks = pool.map((p) => {
    const copy = p.cloneNode(true) as SVGElement;
    copy.setAttribute("data-pour", "");
    rig.add(copy, () => rig.sauce, p);
    return copy;
  });
  const run = flow(neck, 58);
  if (necks.length) rig.mask(necks, [run.node]);

  // One shadow and one set of lights lie under and over all of it: they show where the sauce has been.
  const brow = spread([-14, -128], 170, 54, top);
  const trails = DRIPS.map((d) => ({
    ...d,
    ...flow(
      [
        [d.x, d.edge - 20],
        [d.x, d.tip - d.r + 6],
      ],
      2 * d.r + 14,
    ),
  }));
  const wide = spread(middle, rx, ry, at);
  const lake = pool.length ? [run.node.cloneNode() as SVGElement, wide.node] : [];
  const over = [...rig.named("shade"), ...rig.named("highlight")];
  rig.mask(over, [brow.node, ...trails.map((d) => d.node), ...lake]);

  const pour = stream(rig, rig.sauce.getAttribute("data-look") === "glaze" ? 9 : 13, 0.34);
  return (t) => {
    pour(t, [mix(-14, -30, beat(t, FALL, 0.3, IN_OUT)), -140]);
    const across = t > FALL ? mix(0.16, 1, beat(t, FALL, 0.22, OUT)) : 0;
    const down = t > FALL ? mix(0.35, 1, beat(t, FALL + 0.02, 0.25, OUT)) : 0;
    for (const part of body) rig.move(part, scaled(top, across, down));
    for (const part of drips) rig.fade(part, 0);
    const settled = mix(0.86, 1, beat(t, 0.16, 0.18));
    brow.to(across * settled, down * settled);
    // The lights lie where the settled sauce catches them, so they wait until it has spread that far.
    for (const part of rig.named("highlight")) rig.fade(part, beat(t, 0.2, 0.14));
    const ran = pool.length ? beat(t, 0.38, 0.13, IN) : 0;
    const full = beat(t, 0.48, 0.2, OUT);
    for (const [i, d] of falling.entries()) {
      const p = beat(t, d.from, d.seconds, IN_OUT);
      // It comes out from under the brow's edge; the web between two drips fills in once they have run.
      const web = 1 - beat(p, 0.8, 0.2);
      d.to(p > 0, (d.edge - d.tip) * (1 - p), (d.edge + 10 - HEM) * web);
      trails[i]?.to(p ** 1.6);
    }
    const { tip, r } = DRIPS[feeds];
    const on = ran * (at[1] - tip);
    // It sinks into the pool, which by then is wider than the bead.
    lead?.to(on > 0 && full < 0.4, on, tip - 2 * r - HEM + on);
    if (!pool.length) return;
    for (const line of [run.node, ...lake.slice(0, 1)]) {
      line.setAttribute("opacity", ran > 0 ? "1" : "0");
      line.setAttribute("stroke-dashoffset", n(1 - ran));
    }
    const [w, h] = full > 0 ? [mix(0.2, 1, full), mix(0.42, 1, full)] : [0, 0];
    for (const part of pool) rig.move(part, scaled(at, w, h));
    // Its shadow and lights lag behind its edge, or they would show on the bare base.
    wide.to(w * mix(0.6, 1, full * full), h * mix(0.6, 1, full * full));
  };
}

// --- thin

/** Its runs: the two long ones, which reach the pool if there is one, then the two short ones. */
const LONG = {
  pool: [
    [
      [-43, -100],
      [-49, -52],
      [-45, 0],
      [-47, 62],
    ],
    [
      [67, -90],
      [77, -50],
      [75, -12],
      [71, 58],
    ],
  ],
  none: [
    [
      [-43, -100],
      [-49, -62],
      [-46, -16],
    ],
    [
      [67, -90],
      [77, -60],
      [74, -30],
    ],
  ],
} as const;
const SHORT = [
  [
    [-91, -108],
    [-103, -74],
    [-101, -38],
  ],
  [
    [7, -96],
    [13, -54],
    [10, -26],
  ],
] as const;

/** Splashes flat, is down the topping at once, and spreads out where the runs arrive. */
function wet(rig: Rig): Pose {
  const pool = rig.named("pool");
  const [glints, poolGlints] = [
    rig.named("highlight").slice(-1),
    rig.named("highlight").slice(0, -1),
  ];
  const top: Pt = [-5, -140];
  const film = spread([-5, -128], 160, 66);
  const runs = [...(pool.length ? LONG.pool : LONG.none), ...SHORT].map((pts, i) => ({
    ...flow(pts, 40),
    from: 0.13 + 0.035 * i,
  }));
  rig.mask(rig.named("body"), [film.node, ...runs.map((r) => r.node)]);
  const at: Pt = [-47, 62];
  const pour = stream(rig, 5.5, 0.26);
  return (t) => {
    pour(t, [mix(-5, 20, beat(t, FALL, 0.2, IN_OUT)), -140]);
    const splash = beat(t, FALL * 0.8, 0.13, FAST_OUT);
    for (const part of rig.named("body"))
      rig.move(
        part,
        splash > 0 ? scaled(top, mix(0.15, 1, splash), mix(0.3, 1, splash)) : "scale(0)",
      );
    for (const r of runs) r.to(beat(t, r.from, 0.16, IN_OUT));
    for (const part of rig.named("drips")) {
      const fall = beat(t, 0.4, 0.12, IN);
      rig.move(part, `translate(0 ${n(-24 * (1 - fall))})`);
      rig.fade(part, beat(t, 0.38, 0.04));
    }
    const full = beat(t, 0.27, 0.31, FAST_OUT);
    for (const part of pool) {
      rig.move(part, full > 0 ? scaled(at, mix(0.12, 1, full), mix(0.3, 1, full)) : "scale(0)");
      // The stain it soaks into the rice comes after the sauce.
      const stain = part.children[0];
      if (stain instanceof SVGElement && part.children.length > 1)
        rig.fade(stain, beat(t, 0.44, 0.16));
    }
    for (const part of glints) rig.fade(part, beat(t, 0.34, 0.1));
    for (const part of poolGlints) rig.fade(part, beat(t, 0.48, 0.1));
  };
}

// --- on the base alone

/** Lands in the middle and levels out: first wide, then deep, slower the thicker it is. */
function puddle(rig: Rig, look: SauceLook): Pose {
  const thin = look === "wet";
  const shine = rig.named("highlight");
  const pour = stream(rig, thin ? 5.5 : look === "glaze" ? 9 : 13, thin ? 0.26 : 0.38);
  const seconds = POUR_SECONDS[look] - FALL;
  const ease = thin ? FAST_OUT : OUT;
  return (t) => {
    pour(t, [-10, -6]);
    const p = beat(t, FALL, seconds, ease);
    const by =
      p > 0
        ? scaled([-10, 0], mix(0.1, 1, p), mix(0.16, 1, beat(t, FALL, seconds, LINEAR) ** 0.6))
        : "scale(0)";
    for (const part of rig.parts) rig.move(part, by);
    for (const part of shine) rig.fade(part, beat(t, seconds * 0.55, 0.16));
  };
}

const POURS: Record<SauceLook, (rig: Rig) => Pose> = {
  zigzag,
  mound,
  blanket: draped,
  glaze: draped,
  wet,
};

const isLook = (v: string | null): v is SauceLook => v !== null && v in POURS;

/** One tween of plain time that draws `pose`, whether it plays, is sought or is rewound. */
function played(seconds: number, layer: Element, pose: Pose) {
  let now = seconds;
  const clock = {
    get t() {
      return now;
    },
    set t(v: number) {
      now = v;
      pose(v);
    },
  };
  const tl = gsap.timeline();
  tl.fromTo(clock, { t: 0 }, { t: seconds, duration: seconds, ease: "none", data: layer }, 0);
  clock.t = 0;
  return tl;
}

function fade(layer: SVGGElement, seconds: number) {
  return played(seconds, layer, (t) => {
    layer.style.opacity = t < seconds ? n(t / seconds) : "";
    if (!layer.getAttribute("style")) layer.removeAttribute("style");
  });
}

const pourAs =
  (style: SauceStyle): SauceEntranceFn =>
  (layer, color, reduced) => {
    const recipe = { kind: "sauce", style, layer, color, reduced } as const;
    pouring.get(layer)?.end();
    pouring.delete(layer);
    const sauce = layer.querySelector<SVGElement>("[data-look]");
    const look = sauce?.getAttribute("data-look") ?? null;
    if (reduced || !sauce || !isLook(look)) {
      const seconds = reduced ? REDUCED_FADE_SECONDS : FALLBACK_FADE;
      const tl = fade(layer, seconds);
      return remember(seal(tl, { land: 0, settle: seconds, end: seconds }), recipe);
    }
    const rig = new Rig(layer, sauce);
    pouring.set(layer, rig);
    const pose = poolOf(rig) === "puddle" ? puddle(rig, look) : POURS[look](rig);
    const seconds = POUR_SECONDS[look];
    const tl = played(seconds, layer, (t) => {
      if (rig.ended) return;
      if (t >= seconds) {
        rig.rest();
        return;
      }
      rig.start();
      pose(t);
    });
    return remember(seal(tl, { land: FALL, settle: seconds, end: seconds }), recipe);
  };

/** C7 names an entrance by how the sauce is served. How it pours is its look's, so both are one. */
export const drizzle = pourAs("drizzle");
export const dollop = pourAs("dollop");
