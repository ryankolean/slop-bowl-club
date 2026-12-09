// @ts-check
// One kit from one picked original: cutout, color normalize, trim, compositing, WebP 2x and 1x,
// and the kit.json sidecar (contract C6). Pure apart from encoding: no file system access.
import { INGREDIENTS, SAUCE_COMPONENTS } from "../../../src/data/index.ts";
import { BUDGETS, KIT_FILES } from "./budgets.mjs";
import { balance, cutout, normalizeMean, roundClip, seamless } from "./cutout.mjs";
import { blank, composite, crop, dominant, encodeWebp, fit, resize, trim } from "./image.mjs";

/** @typedef {import("./image.mjs").Image} Image */
/** @typedef {import("./budgets.mjs").Kind} Kind */
/**
 * @typedef {{ kind: Kind, crop?: [number, number, number, number], round?: boolean,
 *   normalize?: string, contrast?: number }} Pipeline
 * @typedef {{ model: string, baseModel: string, quantize: number, steps: number, width: number,
 *   height: number, seed: number, prompt: string, date: string, source: string,
 *   pipeline: Pipeline }} Generation
 */

// A portion or ramekin fills about 85% of the hero square (brand guide, Prompt template).
export const HERO_FILL = 0.85;
// A base's hero is the middle of its bowl: a square this share of the cutout's short side stays
// inside the rim line, so the card shows only the base.
export const BASE_HERO_CROP = 0.55;
// First WebP quality per file; the encoder steps down by 4 until the file fits its budget.
/** @type {Record<import("./budgets.mjs").BudgetName, number>} */
const QUALITY = { hero: 80, portion: 82, base: 82, bowl: 82, linen: 78, gear: 82 };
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
  if (id === "bowl" || id === "linen") return id;
  if (id === "cup" || id === "bottle") return "gear";
  throw new Error(`${id} is not a catalog or shared art id`);
}

/** @param {Image} img @param {number} side @returns {Image} a centered square crop */
function square(img, side) {
  const s = Math.min(side, img.w, img.h);
  const l = Math.floor((img.w - s) / 2);
  const t = Math.floor((img.h - s) / 2);
  return crop(img, [l, t, l + s, t + s]);
}

/** @param {Image} img */
const half = (img) =>
  resize(img, Math.max(1, Math.round(img.w / 2)), Math.max(1, Math.round(img.h / 2)));

/**
 * The card hero: `art` scaled to fill HERO_FILL of the square, centered on a crop of the linen.
 * @param {Image} art @param {Image} linen the 2x linen tile
 */
export function onLinen(art, linen) {
  const side = BUDGETS.hero.px;
  const hero = square(linen, side);
  const sized = hero.w === side ? hero : resize(hero, side, side);
  const p = fit(art, Math.round(side * HERO_FILL));
  // fit only shrinks; a small cutout is scaled up so every card fills the same share.
  const k = Math.round(side * HERO_FILL) / Math.max(p.w, p.h);
  const scaled = k > 1 ? resize(p, Math.round(p.w * k), Math.round(p.h * k)) : p;
  composite(sized, scaled, Math.floor((side - scaled.w) / 2), Math.floor((side - scaled.h) / 2));
  return sized;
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
 * @param {{ id: string, original: Image, generation: Generation, linen?: Image | null }} a
 *   `linen` is the 2x linen tile, needed by portions and ramekins (their heroes sit on it).
 * @returns {Promise<{ files: Map<string, Uint8Array>, sidecar: Record<string, unknown>, tile?: Image }>}
 */
export async function buildKit({ id, original, generation, linen }) {
  const p = generation.pipeline;
  let img = p.crop ? crop(original, p.crop) : original;
  /** @type {Partial<Record<import("./budgets.mjs").KitFile, Image>>} 2x images by kit file name */
  const out = {};
  /** @type {Image} */
  let art;
  if (p.kind === "linen") {
    if (p.normalize) img = normalizeMean(img, p.normalize, p.contrast ?? 1);
    const s = Math.min(img.w, img.h);
    art = seamless(resize(square(img, s), BUDGETS.linen.px, BUDGETS.linen.px));
    out.hero = art;
  } else {
    let cut = trim(cutout(balance(img)));
    if (p.round) cut = trim(roundClip(cut));
    art = cut;
    if (p.kind === "portion" || p.kind === "ramekin") {
      if (!linen) throw new Error(`${id}: its hero sits on linen; pick or build linen first`);
      if (p.kind === "portion") out.portion = fit(cut, BUDGETS.portion.px);
      out.hero = onLinen(cut, linen);
    } else if (p.kind === "base") {
      out.base = fit(cut, BUDGETS.base.px);
      const middle = square(cut, Math.round(Math.min(cut.w, cut.h) * BASE_HERO_CROP));
      const hero = blank(middle.w, middle.h);
      // The crop sits inside the rim, so it is opaque; the fill only guards a stray soft pixel.
      hero.data.fill(255);
      composite(hero, middle, 0, 0);
      out.hero = resize(hero, BUDGETS.hero.px, BUDGETS.hero.px);
    } else {
      out.hero = fit(cut, BUDGETS[p.kind === "bowl" ? "bowl" : "gear"].px);
    }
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
  return { files, sidecar, ...(p.kind === "linen" ? { tile: art } : {}) };
}
