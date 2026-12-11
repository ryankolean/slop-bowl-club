// Not @ts-check: noUncheckedIndexedAccess would put a non-null assertion on every pixel read.
// Cutout and color passes, ported from docs/brand/tools/process_examples.py (the reference the
// brand guide approved). No ML segmentation: rembg left pale food half-transparent on this art.
import { blank } from "./image.mjs";

/** @typedef {import("./image.mjs").Image} Image */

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
 * Pixels reachable from the border through `pass` (4-connected).
 * @param {Uint8Array} pass @param {number} w @param {number} h
 */
function floodFromBorder(pass, w, h) {
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let top = 0;
  const seed = (/** @type {number} */ i) => {
    if (pass[i] && !seen[i]) {
      seen[i] = 1;
      stack[top++] = i;
    }
  };
  for (let x = 0; x < w; x++) {
    seed(x);
    seed((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    seed(y * w);
    seed(y * w + w - 1);
  }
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

/** @param {Uint8Array} m @param {number} w @param {number} h */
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
 * @param {Image} img @returns {Image}
 */
export function cutout(img) {
  const { w, h } = img;
  const ground = groundColor(img);
  const pass = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const p = [img.data[i * 4], img.data[i * 4 + 1], img.data[i * 4 + 2]];
    const near = Math.max(...p.map((v, c) => Math.abs(v - ground[c]))) < 22;
    // A painted cast shadow is the ground scaled down about evenly on every channel; the
    // warm-brown outline is not (its blue drops far more than its red).
    const ratio = p.map((v, c) => v / Math.max(ground[c], 1));
    const shadow =
      Math.max(...ratio) - Math.min(...ratio) < 0.12 && (ratio[0] + ratio[1] + ratio[2]) / 3 > 0.55;
    pass[i] = near || shadow ? 1 : 0;
  }
  const outside = floodFromBorder(pass, w, h);
  let fg = outside.map((v) => 1 - v);
  for (const erode of [true, true, false, false]) fg = morph(fg, w, h, erode);
  const background = floodFromBorder(
    fg.map((v) => 1 - v),
    w,
    h,
  );
  fg = background.map((v) => 1 - v);
  fg = mainParts(fg, w, h);
  const soft = gaussian(Float64Array.from(morph(fg, w, h, true)), w, h, 0.7);
  const out = blank(w, h);
  out.data.set(img.data);
  for (let i = 0; i < w * h; i++)
    out.data[i * 4 + 3] = Math.floor(Math.min(1, Math.max(0, soft[i])) * 255);
  return out;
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

/**
 * Linen only: scales the tile so its mean is `target`, then pulls the weave toward the mean by
 * `contrast` (1 keeps it, 0.5 halves it), so food reads in front of it.
 * @param {Image} img @param {string} target #rrggbb @param {number} contrast
 */
export function normalizeMean(img, target, contrast = 1) {
  const t = [1, 3, 5].map((i) => parseInt(target.slice(i, i + 2), 16));
  const mean = [0, 0, 0];
  const n = img.w * img.h;
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) mean[c] += img.data[i * 4 + c] / n;
  const out = blank(img.w, img.h);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) {
      const v = (img.data[i * 4 + c] * t[c]) / Math.max(mean[c], 1);
      out.data[i * 4 + c] = Math.round(t[c] + (v - t[c]) * contrast);
    }
    out.data[i * 4 + 3] = 255;
  }
  return out;
}

/**
 * Makes a square tile wrap without a seam, one axis at a time: the tile is blended with a copy
 * rolled by half its size along that axis, the copy taking over toward the two edges it joins.
 * The copy's own seam sits mid-tile, where its weight is 0. Blending along y with weights that
 * depend only on y keeps the x pass's wrap intact.
 * @param {Image} img square @returns {Image}
 */
export function seamless(img) {
  return roll(roll(img, true), false);
}

/** @param {Image} img @param {boolean} alongX */
function roll(img, alongX) {
  const n = img.w;
  const half = n >> 1;
  const ramp = n / 4;
  const out = blank(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const t = alongX ? x : y;
      const wgt = Math.max(0, 1 - Math.min(t, n - 1 - t) / ramp);
      const i = (y * n + x) * 4;
      const j = alongX ? (y * n + ((x + half) % n)) * 4 : (((y + half) % n) * n + x) * 4;
      for (let c = 0; c < 4; c++)
        out.data[i + c] = Math.round(img.data[i + c] * (1 - wgt) + img.data[j + c] * wgt);
    }
  return out;
}
