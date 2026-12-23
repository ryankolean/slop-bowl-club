// @ts-check
// Draws the component frames (T66): ink outline with a slight wobble, flat fill, one hard shade at
// the lower right. `npm run frames:build` writes src/styles/frames/*.svg; `--check` only compares
// and exits 1 when a file is out of date. src/styles/frames.css cuts them with border-image.
//
// The images are cut at the end of each corner. There the line always sits exactly on its ideal
// path, runs straight and has its plain weight, so pieces meet cleanly however the edges stretch,
// and also when an element is so short that a side piece vanishes.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { mulberry32, seedFrom } from "../../src/lib/rng.ts";
import { COLOR } from "../../src/styles/tokens.ts";

const VARIANTS = [1, 2, 3];
const SEED = "drawn-look";
// Room outside the element's box for the line to wobble into; frames.css sets the same outset.
const MARGIN = 2;
// The line's middle runs where the middle of a 2 px CSS border would.
const INSET = MARGIN + 1;

/**
 * Sizes in px at 1:1. `corner` is the unstretched part, `mid` the stretched part between corners.
 * `wobble` caps how far the line strays, `weight` how much each side of it swells or thins.
 * `points` is how many sways a horizontal and a vertical side get: few, because a short element
 * squeezes them together.
 * @typedef {{ corner: number, mid: [number, number], radius: number, line: number, shade: number,
 *   wobble: number, weight: number, points: [number, number], openBottom?: boolean }} Shape
 * @type {Record<string, Shape>}
 */
const SHAPES = {
  card: {
    corner: 20,
    mid: [90, 90],
    radius: 12,
    line: 2,
    shade: 5,
    wobble: 1,
    weight: 0.28,
    points: [2, 1],
  },
  pill: {
    corner: 22,
    mid: [90, 8],
    radius: 22,
    line: 2,
    shade: 4,
    wobble: 0.9,
    weight: 0.28,
    points: [1, 0],
  },
  sheet: {
    corner: 20,
    mid: [130, 90],
    radius: 12,
    line: 2,
    shade: 5,
    wobble: 1,
    weight: 0.28,
    points: [3, 1],
    openBottom: true,
  },
  circle: {
    corner: 18,
    mid: [0, 0],
    radius: 18,
    line: 2,
    shade: 3,
    wobble: 0.5,
    weight: 0.25,
    points: [0, 0],
  },
  // The meter: the fill lies on the track, so the two share one size.
  track: {
    corner: 6,
    mid: [160, 4],
    radius: 6,
    line: 1.6,
    shade: 2,
    wobble: 0.6,
    weight: 0.2,
    points: [3, 0],
  },
  fill: {
    corner: 6,
    mid: [160, 4],
    radius: 6,
    line: 1.6,
    shade: 2,
    wobble: 0.6,
    weight: 0.2,
    points: [3, 0],
  },
};

/**
 * @typedef {{ shape: string, line: string, fill: string, shade?: string, thicker?: number,
 *   shine?: boolean }} Frame
 * @type {Record<string, Frame>}
 */
const FRAMES = {
  "card-rest": { shape: "card", line: COLOR.line, fill: COLOR.card, shade: COLOR.cardShade },
  "card-selected": {
    shape: "card",
    line: COLOR.accent,
    fill: COLOR.selected,
    shade: COLOR.cardShade,
    thicker: 0.8,
  },
  "card-error": {
    shape: "card",
    line: COLOR.danger,
    fill: COLOR.card,
    shade: COLOR.cardShade,
    thicker: 0.8,
  },
  "pill-rest": { shape: "pill", line: COLOR.line, fill: COLOR.card, shade: COLOR.cardShade },
  "pill-primary": {
    shape: "pill",
    line: COLOR.line,
    fill: COLOR.accent,
    shade: COLOR.accentShade,
    shine: true,
  },
  "pill-selected": {
    shape: "pill",
    line: COLOR.accent,
    fill: COLOR.selected,
    shade: COLOR.cardShade,
    thicker: 0.8,
  },
  "pill-disabled": { shape: "pill", line: COLOR.line, fill: COLOR.card },
  "pill-ink": { shape: "pill", line: COLOR.ink, fill: COLOR.ink },
  "sheet-rest": { shape: "sheet", line: COLOR.line, fill: COLOR.card, shade: COLOR.cardShade },
  "circle-rest": { shape: "circle", line: COLOR.line, fill: COLOR.card, shade: COLOR.cardShade },
  "circle-selected": {
    shape: "circle",
    line: COLOR.line,
    fill: COLOR.accent,
    shade: COLOR.accentShade,
  },
  "track-rest": { shape: "track", line: COLOR.line, fill: COLOR.card, shade: COLOR.cardShade },
  "fill-rest": { shape: "fill", line: COLOR.line, fill: COLOR.accent, shade: COLOR.accentShade },
};

/** @param {number} v */
const num = (v) => String(Math.round(v * 10) / 10 || 0).replace(/^(-?)0\./, "$1.");
/** @param {number[]} vs */
const nums = (vs) => vs.map(num).join(" ").replace(/ -/g, "-");

/**
 * A point on the outline: ideal position, angle of the outward normal, how far the line strays
 * there, and how much its outer and inner sides swell.
 * @typedef {{ x: number, y: number, a: number, off: number, out: number, in: number }} Node
 */

/** Clockwise from the top left corner's end. @param {Shape} s @param {number} seed */
function outline(s, seed) {
  const rnd = mulberry32(seed);
  const between = (/** @type {number} */ lo, /** @type {number} */ hi) => lo + rnd() * (hi - lo);
  const w = 2 * (s.corner + s.mid[0] / 2);
  // An open bottom runs on past the image, which crops it.
  const h = 2 * (s.corner + s.mid[1] / 2) + (s.openBottom ? 2 * s.corner : 0);
  const r = s.radius - 1;
  const cut = s.corner - 1;
  /** @type {Node[]} */
  const nodes = [];
  let side = rnd() < 0.5 ? -1 : 1;
  /** @param {number} x @param {number} y @param {number} a @param {number} amp */
  const add = (x, y, a, amp) => {
    // Sides alternate, so the line sways instead of drifting; 0.6 keeps every sway visible.
    side = -side;
    const loose = amp > 0;
    nodes.push({
      x,
      y,
      a,
      off: loose ? side * between(0.6, 1) * amp : 0,
      out: loose ? between(-1, 1) * s.weight : 0,
      in: loose ? between(-1, 1) * s.weight : 0,
    });
  };
  const [L, T, R, B] = [INSET, INSET, MARGIN + w - 1, MARGIN + h - 1];
  // Each side: start, direction, length, outward normal; then the corner that ends it.
  const sides = /** @type {const} */ ([
    [L, T, 1, 0, R - L, -Math.PI / 2, s.points[0]],
    [R, T, 0, 1, B - T, 0, s.points[1]],
    [R, B, -1, 0, R - L, Math.PI / 2, s.points[0]],
    [L, B, 0, -1, B - T, Math.PI, s.points[1]],
  ]);
  for (const [x, y, dx, dy, len, a, count] of sides) {
    const at = (/** @type {number} */ d, /** @type {number} */ amp) => {
      add(x + dx * d, y + dy * d, a, amp);
    };
    at(cut, 0);
    const span = len - 2 * cut;
    for (let i = 1; i <= count; i++) {
      at(cut + (span * (i + between(-0.22, 0.22))) / (count + 1), s.wobble);
    }
    if (span > 0) at(len - cut, 0);
    // The corner: its own small wobble, in step with its radius. A tight one only ever swells,
    // because a dip there reads as a cut corner.
    const [cx, cy] = [x + dx * (len - r) - Math.cos(a) * r, y + dy * (len - r) - Math.sin(a) * r];
    const arc = (/** @type {number} */ t, /** @type {number} */ amp) => {
      add(cx + Math.cos(a + t) * r, cy + Math.sin(a + t) * r, a + t, amp);
    };
    if (cut > r) arc(0, 0);
    if (r < 12) side = -1;
    arc((Math.PI / 4) * between(0.85, 1.15), s.wobble * r * 0.033);
    if (cut > r) arc(Math.PI / 2, 0);
  }
  return nodes;
}

/** One closed curve through the nodes, `by` px outside the line's middle. @param {Node[]} nodes @param {(n: Node) => number} by */
function contour(nodes, by) {
  const pts = nodes.map((n) => {
    const d = n.off + by(n);
    return { x: n.x + Math.cos(n.a) * d, y: n.y + Math.sin(n.a) * d, a: n.a };
  });
  const first = /** @type {(typeof pts)[0]} */ (pts[0]);
  // Relative commands are short; tracking the rounded pen keeps rounding from adding up.
  let [px, py] = [Number(first.x.toFixed(1)), Number(first.y.toFixed(1))];
  let d = `M${nums([px, py])}c`;
  /** @type {string[]} */
  const segs = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length] ?? first;
    const turn = Math.atan2(Math.sin(q.a - p.a), Math.cos(q.a - p.a));
    // The handle length that draws a circle's arc; a third of the way when the line runs straight.
    const reach = Math.hypot(q.x - p.x, q.y - p.y) / (3 * Math.cos(turn / 4) ** 2);
    const seg = [
      p.x - Math.sin(p.a) * reach,
      p.y + Math.cos(p.a) * reach,
      q.x + Math.sin(q.a) * reach,
      q.y - Math.cos(q.a) * reach,
      q.x,
      q.y,
    ].map((v, k) => v - (k % 2 ? py : px));
    segs.push(nums(seg));
    px += Math.round((seg[4] ?? 0) * 10) / 10;
    py += Math.round((seg[5] ?? 0) * 10) / 10;
  });
  d += segs.join(" ").replace(/ -/g, "-");
  return `${d}z`;
}

/** The hard shade: what is left of the shape when its light side slides up and to the left. @param {Shape} s @param {number} w @param {number} h */
function shadePath(s, w, h) {
  const [L, T, R, B] = [INSET, INSET, MARGIN + w - 1, MARGIN + h - 1];
  const r = s.radius - 1;
  const k = s.shade;
  const cut = s.corner - 1;
  // The inner edge is straight again before the cut, as the outline is.
  const ri = Math.min(r - k * 0.3, cut - k);
  const q = r * (1 - Math.SQRT1_2);
  const p = (/** @type {number[]} */ ...v) => nums(v);
  return (
    // From the top right corner's middle, down the right side.
    `M${p(R - q, T + q)}Q${p(R - k, T + r * 0.75, R - k, T + cut)}V${num(B - k - ri)}` +
    `A${p(ri, ri)} 0 0 1 ${p(R - k - ri, B - k)}H${num(L + cut)}` +
    // Tapers out in the bottom left corner, then back along the outline, under the line.
    `Q${p(L + r * 0.75, B - k, L + q, B - q)}A${p(r, r)} 0 0 0 ${p(L + r, B)}H${num(R - r)}` +
    `A${p(r, r)} 0 0 0 ${p(R, B - r)}V${num(T + r)}A${p(r, r)} 0 0 0 ${p(R - q, T + q)}z`
  );
}

/** @param {Frame} f @param {number} variant */
function draw(f, variant) {
  const s = /** @type {Shape} */ (SHAPES[f.shape]);
  // Seeded by shape, not state: a card keeps its own line when it is picked.
  const nodes = outline(s, seedFrom(SEED, `${f.shape}-${variant}`));
  const w = 2 * s.corner + s.mid[0];
  const h = 2 * s.corner + s.mid[1];
  const drawnH = h + (s.openBottom ? 2 * s.corner : 0);
  const [W, H] = [w + 2 * MARGIN, h + (s.openBottom ? 1 : 2) * MARGIN];
  const half = (s.line + (f.thicker ?? 0)) / 2;
  const r = s.radius - 1;
  const ring = contour(nodes, (n) => half + n.out) + contour(nodes, (n) => -half - n.in);
  // One glint that follows the top left corner, inside the piece that never stretches.
  const g = s.radius - 6.5;
  const [gx, gy] = [MARGIN + s.radius, MARGIN + s.radius];
  const on = (/** @type {number} */ deg) => [
    gx + g * Math.cos((deg * Math.PI) / 180),
    gy + g * Math.sin((deg * Math.PI) / 180),
  ];
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    `<rect x="${INSET}" y="${INSET}" width="${w - 2}" height="${drawnH - 2}" rx="${r}" fill="${f.fill}"/>`,
    f.shade ? `<path d="${shadePath(s, w, drawnH)}" fill="${f.shade}"/>` : "",
    f.shine
      ? `<path d="M${nums(on(205))}A${nums([g, g])} 0 0 1 ${nums(on(250))}" fill="none" stroke="${COLOR.selected}" stroke-width="2.4" stroke-linecap="round"/>`
      : "",
    `<path data-line="" d="${ring}" fill="${f.line}" fill-rule="evenodd"/>`,
    `</svg>\n`,
  ].join("");
}

/** Every file by name. @returns {Map<string, string>} */
function frames() {
  return new Map(
    Object.entries(FRAMES).flatMap(([name, f]) =>
      VARIANTS.map((v) => /** @type {[string, string]} */ ([`${name}-${v}.svg`, draw(f, v)])),
    ),
  );
}

const { values } = parseArgs({
  options: {
    check: { type: "boolean", default: false },
    out: { type: "string", default: join(import.meta.dirname, "../../src/styles/frames") },
  },
});
const want = frames();
const have = existsSync(values.out)
  ? readdirSync(values.out).filter((f) => f.endsWith(".svg"))
  : [];
const extra = have.filter((f) => !want.has(f));
const stale = [...want].filter(
  ([f, svg]) => !have.includes(f) || readFileSync(join(values.out, f), "utf8") !== svg,
);

if (values.check) {
  const bad = [...stale.map(([f]) => f), ...extra].sort();
  if (bad.length > 0) {
    console.error(`frames: out of date, run npm run frames:build: ${bad.join(", ")}`);
    process.exit(1);
  }
} else {
  mkdirSync(values.out, { recursive: true });
  for (const [f, svg] of stale) writeFileSync(join(values.out, f), svg);
  for (const f of extra) rmSync(join(values.out, f));
}
console.log(
  `frames: ${want.size} files${values.check ? " up to date" : `, ${stale.length} written`}`,
);
