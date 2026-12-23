// Not @ts-check: noUncheckedIndexedAccess would put a non-null assertion on every pixel read.
// Cutout and color passes, ported from docs/brand/tools/process_examples.py (the reference the
// brand guide approved). No ML segmentation: rembg left pale food half-transparent on this art.
import { blank } from "./image.mjs";

/** @typedef {import("./image.mjs").Image} Image */
/** @typedef {{ at: [number, number], drop: string }} Gap a place in a gap, and the color it adds */

/** Per-channel median of the outermost ring of pixels: the painted ground. @param {Image} img */
export function groundColor(img) {
  /** @type {number[][]} */
  const ch = [[], [], []];
  const push = (/** @type {number} */ x, /** @type {number} */ y) => {
    const i = (y * img.w + x) * 4;
    for (let c = 0; c < 3; c++) ch[c].push(img.data[i + c]);
  };
  // Same order and duplicates as numpy's concatenate of the four edges, so the median matches.
  for (let x = 0; x < img.w; x++) push(x, 0);
  for (let x = 0; x < img.w; x++) push(x, img.h - 1);
  for (let y = 0; y < img.h; y++) push(0, y);
  for (let y = 0; y < img.h; y++) push(img.w - 1, y);
  return ch.map((v) => {
    v.sort((a, b) => a - b);
    const m = v.length >> 1;
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  });
}

/**
 * Pixels reachable through `pass` (4-connected) from the pixels in `starts`.
 * @param {ArrayLike<number>} pass @param {number} w @param {number} h @param {Iterable<number>} starts
 */
function flood(pass, w, h, starts) {
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let top = 0;
  const seed = (/** @type {number} */ i) => {
    if (pass[i] && !seen[i]) {
      seen[i] = 1;
      stack[top++] = i;
    }
  };
  for (const i of starts) seed(i);
  while (top > 0) {
    const i = stack[--top];
    const x = i % w;
    if (x > 0) seed(i - 1);
    if (x < w - 1) seed(i + 1);
    if (i >= w) seed(i - w);
    if (i < w * (h - 1)) seed(i + w);
  }
  return seen;
}

/** The index of every pixel on the picture's edge. @param {number} w @param {number} h */
function* border(w, h) {
  for (let x = 0; x < w; x++) {
    yield x;
    yield (h - 1) * w + x;
  }
  for (let y = 0; y < h; y++) {
    yield y * w;
    yield y * w + w - 1;
  }
}

/** Binary erosion or dilation with the 3x3 cross; outside the image counts as 0. */
/** @param {Uint8Array} m @param {number} w @param {number} h @param {boolean} erode */
function morph(m, w, h, erode) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const n = [
        m[i],
        x > 0 ? m[i - 1] : 0,
        x < w - 1 ? m[i + 1] : 0,
        y > 0 ? m[i - w] : 0,
        y < h - 1 ? m[i + w] : 0,
      ];
      out[i] = erode ? (n.every(Boolean) ? 1 : 0) : n.some(Boolean) ? 1 : 0;
    }
  return out;
}

/**
 * Keeps every 4-connected part of `m` at least `KEEP_SHARE` the size of the largest. A portion
 * may be several separate pieces (halved eggs, tuna cubes, shrimp); stray drips and crumbs are
 * far smaller than any piece.
 */
const KEEP_SHARE = 0.15;

/** @param {ArrayLike<number>} m @param {number} w @param {number} h */
function mainParts(m, w, h) {
  const label = new Int32Array(w * h);
  const stack = new Int32Array(w * h);
  /** @type {number[]} */
  const sizes = [0];
  let next = 0;
  for (let start = 0; start < w * h; start++) {
    if (!m[start] || label[start]) continue;
    next += 1;
    let size = 0;
    let top = 0;
    label[start] = next;
    stack[top++] = start;
    while (top > 0) {
      const i = stack[--top];
      size += 1;
      const x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j >= 0 && j < w * h && m[j] && !label[j]) {
          label[j] = next;
          stack[top++] = j;
        }
      }
    }
    sizes.push(size);
  }
  const floor = Math.max(...sizes) * KEEP_SHARE;
  return label.map((l) => (l > 0 && sizes[l] >= floor ? 1 : 0));
}

/** Separable Gaussian, scipy's default reflect mode and truncate 4. */
/** @param {Float64Array} v @param {number} w @param {number} h @param {number} sigma */
function gaussian(v, w, h, sigma) {
  const r = Math.floor(4 * sigma + 0.5);
  const k = Array.from({ length: 2 * r + 1 }, (_, i) =>
    Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)),
  );
  const sum = k.reduce((a, b) => a + b, 0);
  const kern = k.map((x) => x / sum);
  const reflect = (/** @type {number} */ i, /** @type {number} */ n) =>
    i < 0 ? -i - 1 : i >= n ? 2 * n - i - 1 : i;
  const tmp = new Float64Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let d = -r; d <= r; d++) s += v[y * w + reflect(x + d, w)] * kern[d + r];
      tmp[y * w + x] = s;
    }
  const out = new Float64Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let d = -r; d <= r; d++) s += tmp[reflect(y + d, h) * w + x] * kern[d + r];
      out[y * w + x] = s;
    }
  return out;
}

/**
 * Removes the flat ground and any painted cast shadow by flood fill from the border. The style's
 * fine outline closes every element, so a fill that may only cross ground-colored or
 * shadow-colored pixels stops at it, and light food inside (rice, tofu tops, the bowl glaze) is
 * never reached. Every piece of the portion is kept; stray crumbs and drips are dropped.
 *
 * Paper or shadow that the food closes in has the same colors as shine marks and pale flesh, so no
 * rule can tell them apart: `open` names each such gap by a point inside it, and the same fill
 * runs from there.
 * @param {Image} img
 * @param {{ drop?: string[] | undefined, open?: [number, number][] | undefined,
 *   gaps?: Gap[] | undefined, repaint?: boolean,
 *   opened?: (at: [number, number], px: number) => void }} [marks]
 *   `drop`: colors (#rrggbb) of painted shadows that are not an even darkening of the ground; a
 *   fill may cross them too. `open`: [x, y] in this image's pixels. `gaps`: places whose fill may
 *   also cross one color of their own, for a shadow that the food's own edges come close to.
 *   `opened`: told how many pixels each place cleared, `open` first. `repaint`: clean the rim by
 *   color (`repaintRim`) instead of shaving a pixel off it, so a fine outline stays whole.
 * @returns {Image}
 */
export function cutout(
  img,
  { drop = [], open = [], gaps = [], repaint = false, opened = () => undefined } = {},
) {
  const { w, h } = img;
  const ground = groundColor(img);
  const like = (/** @type {number} */ i, /** @type {string} */ hex) =>
    [1, 3, 5].every(
      (at, c) => Math.abs(img.data[i * 4 + c] - parseInt(hex.slice(at, at + 2), 16)) < 16,
    );
  const pass = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const p = [img.data[i * 4], img.data[i * 4 + 1], img.data[i * 4 + 2]];
    const near = Math.max(...p.map((v, c) => Math.abs(v - ground[c]))) < 22;
    // A painted cast shadow is the ground scaled down about evenly on every channel; the
    // warm-brown outline is not (its blue drops far more than its red).
    const ratio = p.map((v, c) => v / Math.max(ground[c], 1));
    const shadow =
      Math.max(...ratio) - Math.min(...ratio) < 0.12 && (ratio[0] + ratio[1] + ratio[2]) / 3 > 0.55;
    pass[i] = near || shadow || drop.some((hex) => like(i, hex)) ? 1 : 0;
  }
  // Checked by color only: a place on a shine mark or on flesh as pale as the paper passes, and cuts a
  // hole there. Nothing here can tell; `opened` gives each hole's size for a person to judge.
  const places = [...open.map((at) => ({ at, drop: "" })), ...gaps].map((gap) => {
    const [x, y] = gap.at;
    if (x < 0 || y < 0 || x >= w || y >= h) throw new Error(`open [${x}, ${y}] is outside the art`);
    const from = y * w + x;
    const through = gap.drop ? pass.map((v, i) => (v || like(i, gap.drop) ? 1 : 0)) : pass;
    if (!through[from])
      throw new Error(`open [${x}, ${y}] is on food, not on the ground or its shadow`);
    return { at: gap.at, from, through };
  });
  const outside = flood(pass, w, h, border(w, h));
  let fg = outside.map((v) => 1 - v);
  for (const erode of [true, true, false, false]) fg = morph(fg, w, h, erode);
  const background = flood(
    fg.map((v) => 1 - v),
    w,
    h,
    border(w, h),
  );
  // Gaps open after that smoothing, which would eat the thin strands around them.
  for (const { at, from, through } of places) {
    let px = 0;
    flood(through, w, h, [from]).forEach((v, i) => {
      if (!v || background[i]) return;
      background[i] = 1;
      px += 1;
    });
    opened(at, px);
  }
  fg = mainParts(
    background.map((v) => 1 - v),
    w,
    h,
  );
  const soft = gaussian(Float64Array.from(repaint ? fg : morph(fg, w, h, true)), w, h, 0.7);
  const out = blank(w, h);
  out.data.set(img.data);
  for (let i = 0; i < w * h; i++)
    out.data[i * 4 + 3] = Math.floor(Math.min(1, Math.max(0, soft[i])) * 255);
  if (repaint) repaintRim(out, fg, ground);
  return out;
}

// How deep paper can show through the paint at a cut edge, and how far to look for clean paint.
const RIM = { depth: 3, reach: 2 };

/**
 * Repaints the rim of a cutout, in place. Its outermost pixels are part food and part paper (or
 * painted shadow), which shows as a pale line on a dark bowl. Each takes the color least like the
 * ground among itself and its deeper neighbors: the outline, or the food where it has none.
 * @param {Image} cut @param {ArrayLike<number>} mask what was kept @param {number[]} ground
 */
function repaintRim(cut, mask, ground) {
  const { w, h } = cut;
  const src = cut.data.slice();
  const depth = new Uint8Array(w * h);
  for (let k = 0, m = mask; k <= RIM.depth; k++) {
    for (let i = 0; i < w * h; i++) depth[i] += m[i] ? 1 : 0;
    m = morph(m, w, h, true);
  }
  const far = (/** @type {number} */ i) =>
    ground.reduce((sum, g, c) => sum + Math.abs(src[i * 4 + c] - g), 0);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (depth[i] > RIM.depth || src[i * 4 + 3] === 0) continue;
      let best = i;
      for (let v = Math.max(0, y - RIM.reach); v <= Math.min(h - 1, y + RIM.reach); v++)
        for (let u = Math.max(0, x - RIM.reach); u <= Math.min(w - 1, x + RIM.reach); u++) {
          const j = v * w + u;
          if (depth[j] > depth[i] && far(j) > far(best)) best = j;
        }
      for (let c = 0; c < 3; c++) cut.data[i * 4 + c] = src[best * 4 + c];
    }
}

/**
 * Clips a round item (the sauce cup) to its rim circle. A glass's painted cast shadow hugs the
 * rim on the lower right and survives the flood fill there, so the circle is fitted to the
 * upper-left rim, which light keeps shadow-free.
 * @param {Image} img @returns {Image}
 */
export function roundClip(img) {
  const { w, h } = img;
  const solid = (/** @type {number} */ x, /** @type {number} */ y) =>
    img.data[(y * w + x) * 4 + 3] > 40;
  /** @type {[number, number][]} */
  const pts = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (solid(x, y)) {
        pts.push([x, y]);
        break;
      }
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; y++)
      if (solid(x, y)) {
        pts.push([x, y]);
        break;
      }
  const upperLeft = pts.filter(([x, y]) => {
    const a = (Math.atan2(y - h * 0.48, x - w * 0.45) * 180) / Math.PI;
    return a < -60 || a > 120;
  });
  // Least squares for x^2 + y^2 = 2 cx x + 2 cy y + c, by the 3x3 normal equations.
  const A = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const B = [0, 0, 0];
  for (const [x, y] of upperLeft) {
    const row = [2 * x, 2 * y, 1];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) A[i][j] += row[i] * row[j];
      B[i] += row[i] * (x * x + y * y);
    }
  }
  const [cx, cy, c] = solve3(A, B);
  const r = Math.sqrt(c + cx * cx + cy * cy) * 1.009;
  const out = blank(w, h);
  out.data.set(img.data);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = Math.min(1, Math.max(0, (r - Math.hypot(x - cx, y - cy)) / (r * 0.008)));
      const i = (y * w + x) * 4 + 3;
      out.data[i] = Math.floor(out.data[i] * k);
    }
  return out;
}

/** @param {number[][]} A @param {number[]} B */
function solve3(A, B) {
  const m = A.map((row, i) => [...row, B[i]]);
  for (let col = 0; col < 3; col++) {
    let pivot = col;
    for (let r = col + 1; r < 3; r++) if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
    [m[col], m[pivot]] = [m[pivot], m[col]];
    for (let r = 0; r < 3; r++) {
      if (r === col) continue;
      const f = m[r][col] / m[col][col];
      for (let k = col; k < 4; k++) m[r][k] -= f * m[col][k];
    }
  }
  return m.map((row, i) => row[3] / row[i]);
}

// The painted ground of the 12 approved example originals (docs/brand/examples, seed picks), median
// per channel. The model paints a near-white cream ground whatever the prompt says, and its warmth
// drifts a little between runs; `balance` maps each original's ground back to this one.
export const REFERENCE_GROUND = [254, 248, 237];
// A gentle correction only: never more than 6% on a channel, so painted food color stays as drawn.
const MAX_GAIN = 0.06;

/**
 * The spec's color normalization for painted art: a per-channel gain that maps the original's
 * ground to REFERENCE_GROUND, clamped, applied before cutout.
 * @param {Image} img @returns {Image}
 */
export function balance(img) {
  const ground = groundColor(img);
  const gain = ground.map((g, c) =>
    Math.min(1 + MAX_GAIN, Math.max(1 - MAX_GAIN, REFERENCE_GROUND[c] / Math.max(g, 1))),
  );
  const out = blank(img.w, img.h);
  for (let i = 0; i < img.w * img.h; i++) {
    for (let c = 0; c < 3; c++) out.data[i * 4 + c] = Math.round(img.data[i * 4 + c] * gain[c]);
    out.data[i * 4 + 3] = img.data[i * 4 + 3];
  }
  return out;
}
