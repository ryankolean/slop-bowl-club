// The shapes a pour is made of: fronts that uncover the drawn sauce, and the stream that feeds them.
import { el, n, newId, scaled, type Rig } from "./rig.ts";
import { beat, FALL, OUT, type Pt } from "./time.ts";

/** A white mask line that is drawn on from its start; its round end is the front of the sauce. */
export function flow(points: readonly Pt[], width: number) {
  const length = points.reduce((sum, [x, y], i) => {
    const [px, py] = points[i - 1] ?? [x, y];
    return sum + Math.hypot(x - px, y - py);
  }, 0);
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
    /** Drawn to `p`, stopping `back` units short of it. */
    to: (p: number, back = 0) => {
      const drawn = p - back / length;
      // A line of no length still draws its round end.
      node.setAttribute("opacity", drawn > 0 ? "1" : "0");
      node.setAttribute("stroke-dashoffset", n(1 - Math.max(0, drawn)));
    },
  };
}

/** A white mask oval that grows from its middle, or from `from`. */
export function spread([cx, cy]: Pt, rx: number, ry: number, from: Pt = [cx, cy]) {
  const node = el("ellipse", { cx, cy, rx, ry, fill: "white" });
  return {
    node,
    /** Grown to its share across and down, its edge `back` units short of that. */
    to: (sx: number, sy = sx, back = 0) => {
      const [w, h] = [Math.max(0, sx - back / rx), Math.max(0, sy - back / ry)];
      node.setAttribute("transform", w && h ? scaled(from, w, h) : scaled(from, 0, 0));
    },
  };
}

type Front = { nodes: SVGElement[]; to: (t: number, rim: number) => void };

/** How far behind the front each tone stops, in painting order: the rim, its shade, the sauce, its light. */
const RIMS: readonly number[] = [0, 3.6, 10, 17];

/**
 * Uncovers the drawn sauce behind a moving front. Each tone has a front of its own, a little behind the
 * darker one it lies on, so the sauce has its dark rim and its shade wherever it has got to.
 */
export function rimmed(rig: Rig, front: () => Front): (t: number) => void {
  const painted = ["body", "drips", "pool"].flatMap((name) => rig.named(name));
  const lights = rig.named("highlight");
  // A clear sauce's glow is a tone like the others; the shines wait for the end anyway.
  const tones = RIMS.map((_, i) =>
    [
      ...painted.map((part) => part.children[i]),
      ...(i === 0 ? rig.named("shade") : []),
      ...(i === 2 ? lights : []),
    ].filter((e) => e !== undefined),
  );
  const fronts = tones.map((parts, i) => {
    const f = front();
    if (parts.length) rig.mask(parts, f.nodes);
    return { ...f, rim: RIMS[i] ?? 0 };
  });
  return (t) => {
    // At the end every front is past the edge of the drawing, which has a rim of its own there.
    const short = 1 - beat(t, 0.5, 0.12);
    for (const f of fronts) f.to(t, f.rim * short);
  };
}

/** How far up the stream is drawn from: out of sight above the bowl. */
const ABOVE = 1000;

/**
 * The falling sauce, about `r` wide on either side, from its head at 0 up to its tail: narrow where it has
 * fallen furthest, lumpy, never quite straight, and thinning out to a thread and two drops.
 */
function strand(r: number, long: number) {
  const half = (s: number) => {
    const p = s / long;
    const body = p < 0.72 ? 0.7 + 0.55 * p : 0.08 + 1.02 * ((1 - p) / 0.28) ** 1.2;
    return r * Math.max(0, body) * (1 + 0.13 * Math.sin(s / 36) + 0.07 * Math.sin(s / 15 + 1));
  };
  const middle = (s: number) => 0.42 * r * Math.sin(s / 82) + 0.16 * r * Math.sin(s / 37 + 2);
  /** From `from` to `to`, as a share of its half width, moved to the light by `off` of it, plus `more`. */
  const tone = (share: number, off: number, more = 0, from = 0, to = long) => {
    const at: number[] = [];
    // Close together where an end is round, or it would come to a point.
    for (let s = from; s < to; s += s - from < 1.2 * r || to - s < 1.2 * r ? r / 5 : 16) at.push(s);
    const ends = [...at, to].map((s) => {
      const near = to < long ? Math.min(s - from, to - s) : s - from;
      const round = Math.sqrt(1 - (1 - Math.min(1, near / (1.2 * r))) ** 2);
      return { y: -s, x: middle(s) - off * half(s), w: (half(s) * share + more) * round };
    });
    const side = (k: 1 | -1) => ends.map(({ x, y, w }): Pt => [x + k * w, y]);
    return smooth([...side(1), ...side(-1).reverse()]);
  };
  const drops = (more: number) =>
    [
      [34, 0.34],
      [82, 0.22],
    ]
      .map(([s = 0, k = 0]) => {
        const [y, w] = [-long - s, k * r + more];
        const x = middle(long);
        return `M${n(x)} ${n(y - 2.6 * w)}Q${n(x + 1.1 * w)} ${n(y - w)} ${n(x + w)} ${n(y)}A${n(w)} ${n(w)} 0 0 1 ${n(x - w)} ${n(y)}Q${n(x - 1.1 * w)} ${n(y - w)} ${n(x)} ${n(y - 2.6 * w)}Z`;
      })
      .join("");
  return { half, middle, tone, drops };
}

/** A closed curve that passes between the points. */
function smooth(points: readonly Pt[]): string {
  const at = (i: number): Pt => points[i % points.length] ?? [0, 0];
  const between = (i: number) => {
    const [[ax, ay], [bx, by]] = [at(i), at(i + 1)];
    return `${n((ax + bx) / 2)} ${n((ay + by) / 2)}`;
  };
  const curve = points.map(
    (_, i) =>
      `Q${at(i + 1)
        .map(n)
        .join(" ")} ${between(i + 1)}`,
  );
  return `M${between(0)}${curve.join("")}Z`;
}

/** Where it lands it widens into the sauce it feeds. `r` is its half width above that. */
const swell = (r: number) =>
  `M${n(-0.6 * r)} ${n(-4 * r)}C${n(-0.7 * r)} ${n(-2 * r)} ${n(-0.95 * r)} ${n(-1.1 * r)} ${n(-1.35 * r)} 0A${n(1.35 * r)} ${n(0.7 * r)} 0 0 0 ${n(1.35 * r)} 0C${n(0.95 * r)} ${n(-1.1 * r)} ${n(0.7 * r)} ${n(-2 * r)} ${n(0.6 * r)} ${n(-4 * r)}Z`;

/**
 * The sauce on its way down. Its head reaches the food after `FALL`; it runs on into the sauce at `at`,
 * leaning from the spout above (`spout`, by default straight above), and its tail is through soon after `stop`.
 */
export function stream(
  rig: Rig,
  r: number,
  stop: number,
): (t: number, at: Pt, spout?: number) => void {
  const paint = Array.from((rig.named("body")[0] ?? rig.named("pool")[0])?.children ?? []);
  const lights = rig.named("highlight").flatMap((e) => [e, ...e.children]);
  const fill = (e: Element | undefined) => e?.getAttribute("fill") ?? "none";
  const white = fill(lights.at(-1));
  // Of a thin sauce's films the rim is the one dark enough to see alone.
  const clear = rig.sauce.getAttribute("data-look") === "wet";
  const rim = paint.find((e) => Number(e.getAttribute("opacity") ?? 1) > 0.75);

  const long = ABOVE;
  const speed = long / (stop - FALL);
  const { half, middle, tone, drops } = strand(r, long);
  const glints = [0.12, 0.3, 0.46, 0.63].map((p) =>
    tone(0.13, 0.42, 0, p * long, p * long + 5 * r),
  );
  const inner = [
    el("path", { d: tone(1, 0) + drops(0), fill: fill(paint[1]) }),
    el("path", { d: tone(0.74, 0.2), fill: fill(paint[2]) }),
    el("path", { d: tone(0.3, 0.32), fill: fill(clear ? undefined : paint[3]) }),
    el("path", { d: glints.join(""), fill: white, opacity: 0.95 }),
  ];
  const thread = [
    el("path", { d: tone(1, 0) + drops(0), fill: fill(rim), opacity: 0.8 }),
    el("path", { d: glints.join(""), fill: white, opacity: 0.8 }),
  ];
  // It ends where it goes into the sauce. The rim ends sooner, so no line crosses the join.
  const ending = (y: number, kids: SVGElement[]) => {
    const id = newId();
    const window = el("rect", { x: -60, y: -2 * ABOVE, width: 120, height: 2 * ABOVE + y });
    const moving = el("g", {}, kids);
    const node = el("g", { "clip-path": `url(#${id})` }, [
      el("defs", {}, [el("clipPath", { id, clipPathUnits: "userSpaceOnUse" }, [window])]),
      moving,
    ]);
    return { node, moving };
  };
  const outer = clear
    ? []
    : [ending(-1.3 * r, [el("path", { d: tone(1, 0, 3) + drops(2.4), fill: fill(paint[0]) })])];
  const main = ending(clear ? 2 : 0, clear ? thread : inner);
  const foot = el("path", { d: swell(r), fill: fill(clear ? rim : paint[2]) });
  if (clear) foot.setAttribute("opacity", "0.8");
  const node = el("g", {}, [...outer.map((o) => o.node), main.node, ...(clear ? [] : [foot])]);
  rig.above(node);
  return (t, [x, y], spout = x) => {
    const passed = t < FALL ? (t / FALL - 1) * ABOVE : (t - FALL) * speed;
    const over = passed > long + 110;
    node.setAttribute("opacity", t > 0 && !over ? "1" : "0");
    const lean = (Math.atan2(x - spout, ABOVE) * 180) / Math.PI;
    node.setAttribute("transform", `translate(${n(x)} ${n(y)}) skewX(${n(lean)})`);
    for (const { moving } of [...outer, main])
      moving.setAttribute("transform", `translate(0 ${n(passed)})`);
    const here = Math.max(0, Math.min(long, passed));
    // As thick as what is just arriving, so it sinks away under the last thread.
    const thick = (half(here) / r) * beat(t, FALL, 0.05, OUT);
    foot.setAttribute(
      "transform",
      `translate(${n(middle(here))} 0) scale(${n(thick)} ${n(thick)})`,
    );
  };
}
