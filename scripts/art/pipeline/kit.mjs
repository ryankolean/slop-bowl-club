// @ts-check
// One kit from one picked original: cutout, color normalize, trim, compositing, WebP 2x and 1x,
// and the kit.json sidecar (contract C6). Pure apart from encoding: no file system access.
import { INGREDIENTS, SAUCE_COMPONENTS } from "../../../src/data/index.ts";
import { BUDGETS, KIT_FILES } from "./budgets.mjs";
import { balance, cutout, roundClip } from "./cutout.mjs";
import { blank, composite, crop, dominant, encodeWebp, fit, resize, rest, trim } from "./image.mjs";
import { emptied, filled, surface } from "./vessel.mjs";

/** @typedef {import("./image.mjs").Image} Image */
/** @typedef {import("./budgets.mjs").Kind} Kind */
/**
 * @typedef {import("./vessel.mjs").Ellipse} Ellipse
 * @typedef {{ seed: number, rim: Ellipse, empty?: boolean, tilt?: number }} VesselPick the part of
 *   a vessels.json record that shapes the vessel; the rest is its generation record
 * @typedef {{ img: Image, rim: Ellipse }} Vessel cut out, in the original's pixels
 * @typedef {{ kind: Kind, crop?: [number, number, number, number], round?: boolean, tilt?: number,
 *   area?: Ellipse, rim?: Ellipse, empty?: boolean, drop?: string[], open?: [number, number][],
 *   gaps?: import("./cutout.mjs").Gap[],
 *   vessel?: { id: "bowl" | "ramekin", seed: number } }} Pipeline
 * @typedef {{ model: string, baseModel: string, quantize: number, steps: number, width: number,
 *   height: number, seed: number, prompt: string, date: string, source: string,
 *   pipeline: Pipeline }} Generation
 */

// The art fills this share of the hero; the card supplies the ground.
export const HERO_FILL = 0.94;
// An original painted from straight above shows its food inside this share of the vessel's radius.
const FOOD_SHARE = { base: 0.8, ramekin: 0.76 };
// The bowl's inner rim is 400 by 215 in the 1000 canvas; a food surface ships at that shape.
const SURFACE_RATIO = 215 / 400;
// First WebP quality per file; the encoder steps down by 4 until the file fits its budget.
/** @type {Record<import("./budgets.mjs").BudgetName, number>} */
const QUALITY = { hero: 80, chip: 80, portion: 82, base: 82, bowl: 82, gear: 82 };
const MIN_QUALITY = 50;

export const CREDIT = {
  kind: "generated",
  source: "FLUX.1-schnell",
  author: "Slop Bowl Club",
  license: "Apache-2.0",
};

/** The kit kind for a catalog or shared id. @param {string} id @returns {Kind} */
export function kindOf(id) {
  const ingredient = INGREDIENTS.find((i) => i.id === id);
  if (ingredient) return ingredient.step === "base" ? "base" : "portion";
  if (SAUCE_COMPONENTS.some((c) => c.id === id)) return "ramekin";
  if (id === "bowl") return id;
  if (id === "cup" || id === "bottle") return "gear";
  throw new Error(`${id} is not a catalog or shared art id`);
}

/** @param {Image} img */
const half = (img) =>
  resize(img, Math.max(1, Math.round(img.w / 2)), Math.max(1, Math.round(img.h / 2)));

/** Scales so the long edge is `side`, up or down. @param {Image} img @param {number} side */
function toSide(img, side) {
  const k = side / Math.max(img.w, img.h);
  return resize(img, Math.max(1, Math.round(img.w * k)), Math.max(1, Math.round(img.h * k)));
}

/**
 * The hero: `art` centered on clear ground, as large as its shape allows.
 * @param {Image} art @param {"hero" | "chip"} budget
 */
export function heroOf(art, budget) {
  const { px, h = px } = BUDGETS[budget];
  const hero = blank(px, h);
  const k = HERO_FILL * Math.min(px / art.w, h / art.h);
  const sized = resize(art, Math.round(art.w * k), Math.round(art.h * k));
  composite(hero, sized, Math.floor((px - sized.w) / 2), Math.floor((h - sized.h) / 2));
  return hero;
}

/**
 * An empty bowl or ramekin, cut out and ready to fill.
 * @param {Image} original @param {VesselPick} v @returns {Vessel}
 */
export function vessel(original, v) {
  // Not balanced: the owner approved the bowl in the color it was painted.
  const cut = cutout(v.empty ? emptied(original, v.rim) : original);
  if (!v.tilt) return { img: cut, rim: v.rim };
  const [cx, cy, rx, ry] = v.rim;
  return {
    img: resize(cut, cut.w, Math.round(cut.h * v.tilt)),
    rim: [cx, cy * v.tilt, rx, ry * v.tilt],
  };
}

/**
 * The food surface of a filled bowl or ramekin. Without a recorded `area` the original was painted
 * from straight above, so the food is a centered circle inside the cutout.
 * @param {Image} img balanced @param {"base" | "ramekin"} kind @param {Ellipse} [area]
 */
function foodOf(img, kind, area) {
  const w = BUDGETS.base.px;
  const h = Math.round(w * SURFACE_RATIO);
  if (area) return surface(img, area, w, h);
  const cut = trim(roundClip(trim(cutout(img))), 0);
  const r = (Math.min(cut.w, cut.h) / 2) * FOOD_SHARE[kind];
  return surface(cut, [cut.w / 2, cut.h / 2, r, r], w, h);
}

/**
 * Encodes at the first quality that fits the budget.
 * @param {Image} img @param {import("./budgets.mjs").BudgetName} budget @param {string} where
 */
async function encodeWithin(img, budget, where) {
  const limit = BUDGETS[budget].kb * 1024;
  for (let q = QUALITY[budget]; q >= MIN_QUALITY; q -= 4) {
    const bytes = await encodeWebp(img, q);
    if (bytes.length <= limit) return bytes;
  }
  throw new Error(`${where} stays over ${BUDGETS[budget].kb} KB even at quality ${MIN_QUALITY}`);
}

/**
 * Builds one kit.
 * @param {{ id: string, original: Image, generation: Generation, into?: Vessel }} a
 *   `into` is the empty bowl a base's hero is served in, or the ramekin for a sauce.
 * @returns {Promise<{ files: Map<string, Uint8Array>, sidecar: Record<string, unknown>,
 *   opened: { at: [number, number], px: number }[] }>} `opened`: each gap's place in the original and
 *   the pixels cleared from it
 */
export async function buildKit({ id, original, generation, into }) {
  const p = generation.pipeline;
  const img = balance(p.crop ? crop(original, p.crop) : original);
  /** @type {Partial<Record<import("./budgets.mjs").KitFile, Image>>} 2x images by kit file name */
  const out = {};
  /** @type {{ at: [number, number], px: number }[]} */
  const opened = [];
  /** @type {Image} */
  let art;
  if (p.kind === "portion") {
    const [left, top] = p.crop ?? [0, 0];
    /** @param {[number, number]} at @returns {[number, number]} */
    const inCrop = ([x, y]) => [x - left, y - top];
    const cut = cutout(img, {
      drop: p.drop,
      open: p.open?.map(inCrop),
      gaps: p.gaps?.map((g) => ({ ...g, at: inCrop(g.at) })),
      repaint: true,
      opened: ([x, y], px) => opened.push({ at: [x + left, y + top], px }),
    });
    const h = Math.round(cut.h * (p.tilt ?? 1));
    art = trim(h === cut.h ? cut : resize(cut, cut.w, h));
    out.portion = rest(fit(art, BUDGETS.portion.px));
    out.hero = heroOf(trim(art, 0), "hero");
  } else if (p.kind === "base" || p.kind === "ramekin") {
    if (!into) throw new Error(`${id}: needs an empty ${p.kind === "base" ? "bowl" : "ramekin"}`);
    art = foodOf(img, p.kind, p.area);
    if (p.kind === "base") out.base = art;
    const dish = trim(filled(into.img, into.rim, art), 0);
    out.hero = heroOf(dish, p.kind === "base" ? "hero" : "chip");
  } else if (p.kind === "bowl") {
    if (!p.rim) throw new Error(`${id}: needs the ellipse of its rim`);
    const cut = vessel(original, { seed: generation.seed, rim: p.rim, empty: p.empty ?? false });
    // Trimmed to the paint on every side: the renderer sets its width and the line its foot is on.
    art = trim(cut.img, 0);
    out.hero = toSide(art, BUDGETS.bowl.px);
  } else {
    let cut = trim(cutout(img));
    if (p.round) cut = trim(roundClip(cut));
    art = cut;
    out.hero = fit(cut, BUDGETS.gear.px);
  }
  /** @type {Map<string, Uint8Array>} */
  const files = new Map();
  /** @type {Record<string, unknown>} */
  const sizes = {};
  for (const { file, budget } of KIT_FILES[p.kind]) {
    const two = out[file];
    if (!two) throw new Error(`${id}: no ${file} image for a ${p.kind} kit`);
    files.set(`${file}.webp`, await encodeWithin(two, budget, `${id}/${file}.webp`));
    files.set(`${file}@1x.webp`, await encodeWithin(half(two), budget, `${id}/${file}@1x.webp`));
    sizes[file] = { w: two.w, h: two.h };
  }
  const sidecar = {
    id,
    placeholder: false,
    ...sizes,
    dominant: dominant(art),
    credit: { ...CREDIT, prompt: generation.prompt },
    generation,
  };
  return { files, sidecar, opened };
}
