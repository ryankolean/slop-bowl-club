// Not @ts-check: noUncheckedIndexedAccess would put a non-null assertion on every pixel read.
// Bowls and ramekins at the drawn look's camera: clearing a painted bowl, lifting the food surface
// out of a filled one, and setting a surface into an empty one. A `rim` is the ellipse where the
// inner wall meets the lip, [center x, center y, radius x, radius y], in the original's pixels.
import { blank, composite, crop, resize } from "./image.mjs";

/** @typedef {import("./image.mjs").Image} Image */
/** @typedef {[number, number, number, number]} Ellipse */

// How far below the lip a surface sits: its radii against the rim's, and its drop in rim heights.
// The back wall shows above it and the front lip hides its near edge.
export const SURFACE = { scale: 0.93, drop: 0.1 };

/** 1 inside the ellipse, 0 outside, with a soft edge about `px` wide. */
function inside(x, y, [cx, cy, rx, ry], px = 1.2) {
  const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
  return Math.min(1, Math.max(0, ((1 - d) * Math.min(rx, ry)) / px + 0.5));
}

/** @param {Image} img @param {number} x @param {number} y @returns {[number, number, number]} */
function median(img, x, y, r = 4) {
  const ch = [[], [], []];
  for (let j = -r; j <= r; j++)
    for (let i = -r; i <= r; i++) {
      const at = (Math.round(y + j) * img.w + Math.round(x + i)) * 4;
      for (let c = 0; c < 3; c++) ch[c].push(img.data[at + c]);
    }
  return ch.map((v) => v.sort((a, b) => a - b)[v.length >> 1]);
}

const mix = (a, b, t) => a.map((v, c) => v + (b[c] - v) * t);

/**
 * Clears a painted bowl: the food inside `rim` becomes bare glaze in the bowl's own wall color,
 * cel shaded in two tones with a flat floor and one shine, light from the upper left.
 * @param {Image} img @param {Ellipse} rim @returns {Image}
 */
export function emptied(img, rim) {
  const [cx, cy, rx, ry] = rim;
  const wall = median(img, cx, cy - ry * 0.86);
  const shade = wall.map((v, c) => v * [0.91, 0.8, 0.7][c]);
  const line = [168, 92, 48];
  const shine = mix(wall, [255, 255, 255], 0.65);
  const floor = /** @type {Ellipse} */ ([cx, cy + ry * 0.4, rx * 0.5, ry * 0.42]);
  const lit = /** @type {Ellipse} */ ([cx + rx * 0.1, cy + ry * 0.24, rx * 1.02, ry * 1.02]);
  const out = blank(img.w, img.h);
  out.data.set(img.data);
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const m = inside(x, y, rim);
      if (m === 0) continue;
      // The near-left wall faces away from the light: a hard-edged crescent.
      let p = mix(shade, wall, inside(x, y, lit));
      const f = inside(x, y, floor);
      const ring = f * (1 - inside(x, y, [floor[0], floor[1], floor[2] - 2, floor[3] - 1.6]));
      p = mix(p, mix(wall, shade, 0.45), f);
      p = mix(p, line, ring * 0.7);
      const a = (Math.atan2((y - cy) / ry, (x - cx) / rx) * 180) / Math.PI;
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
      if (a > -28 && a < 8) {
        const width = 0.018 * Math.sin(((a + 28) / 36) * Math.PI);
        p = mix(
          p,
          shine,
          Math.min(1, Math.max(0, ((width - Math.abs(d - 0.87)) * rx) / 1.2 + 0.5)),
        );
      }
      const i = (y * img.w + x) * 4;
      for (let c = 0; c < 3; c++)
        out.data[i + c] = Math.round(img.data[i + c] * (1 - m) + p[c] * m);
    }
  return out;
}

/**
 * The food surface inside `area`, stretched to `w` by `h` and cut to the ellipse that fills it.
 * @param {Image} img @param {Ellipse} area @param {number} w @param {number} h @returns {Image}
 */
export function surface(img, [cx, cy, rx, ry], w, h) {
  const box = /** @type {[number, number, number, number]} */ (
    [cx - rx, cy - ry, cx + rx, cy + ry].map(Math.round)
  );
  const out = resize(crop(img, box), w, h);
  const all = /** @type {Ellipse} */ ([(w - 1) / 2, (h - 1) / 2, w / 2, h / 2]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4 + 3;
      out.data[i] = Math.round(out.data[i] * inside(x, y, all));
    }
  return out;
}

/**
 * Sets a food surface into an empty vessel: below the lip, behind its front.
 * @param {Image} vessel cut out, same pixels as `rim` @param {Ellipse} rim @param {Image} food
 * @returns {Image}
 */
export function filled(vessel, rim, food) {
  const [cx, cy, rx, ry] = rim;
  const w = Math.round(rx * SURFACE.scale * 2);
  const h = Math.round(ry * SURFACE.scale * 2);
  const layer = blank(vessel.w, vessel.h);
  composite(
    layer,
    resize(food, w, h),
    Math.round(cx - w / 2),
    Math.round(cy + ry * SURFACE.drop - h / 2),
  );
  for (let y = 0; y < layer.h; y++)
    for (let x = 0; x < layer.w; x++) {
      const i = (y * layer.w + x) * 4 + 3;
      if (layer.data[i]) layer.data[i] = Math.round(layer.data[i] * inside(x, y, rim));
    }
  const out = blank(vessel.w, vessel.h);
  out.data.set(vessel.data);
  composite(out, layer, 0, 0);
  return out;
}
