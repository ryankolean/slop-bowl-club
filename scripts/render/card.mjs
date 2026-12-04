// @ts-check
/// <reference types="vite/client" />
// The 1200x630 link-preview card as one SVG, for resvg. It follows the browser card's "preview"
// layout (src/art/export/card.ts): the export bowl on the left; name, ingredients, kcal / P / C / F,
// allergen tags and the site host on the right. The browser draws text on a canvas; here it is
// SVG <text>, wrapped with resvg's own measurements.
import { PREVIEW } from "../../src/contracts/constants.ts";
import { ingredientById } from "../../src/data/index.ts";
import { roundMacros } from "../../src/lib/macros.ts";
import { COLOR } from "../../src/styles/tokens.ts";
import { bowlImageSrcs, renderBowlSvg } from "../../src/art/export/svg.ts";
import { inlineImages } from "./images.mjs";
import { fit, fontAttrs, measureText, words, wrap, xml } from "./text.mjs";

/** @typedef {import("../../src/contracts/domain.ts").Bowl} Bowl */
/** @typedef {import("../../src/contracts/domain.ts").DerivedBowl} DerivedBowl */
/** @typedef {import("../../src/contracts/domain.ts").Allergen} Allergen */
/** @typedef {import("./text.mjs").Font} Font */

/** Same boxes and sizes as the browser card's "preview" layout. */
const L = {
  bowl: { x: 30, y: 30, w: 570, h: 570 },
  text: { x: 640, y: 56, w: 520, h: 518 },
  size: { name: 54, body: 26, macros: 32, tag: 24, url: 28 },
  lines: { name: 2, body: 3 },
};

/** @type {Readonly<Record<Allergen, string>>} */
const ALLERGEN_LABEL = {
  peanut: "Peanut",
  treenut: "Tree nut",
  sesame: "Sesame",
  soy: "Soy",
  gluten: "Gluten",
  dairy: "Dairy",
  egg: "Egg",
  fish: "Fish",
  shellfish: "Shellfish",
};

/** @param {number} n */
const f = (n) => String(Math.round(n * 100) / 100);

/** @param {number} x @param {number} y @param {Font} font @param {string} fill @param {string} text */
function text(x, y, font, fill, text) {
  return `<text x="${f(x)}" y="${f(y)}" ${fontAttrs(font)} fill="${fill}" xml:space="preserve">${xml(text)}</text>`;
}

/** @param {Bowl} bowl @param {DerivedBowl} derived */
function ingredientLine(bowl, derived) {
  const picks = [...bowl.base, ...bowl.protein, ...bowl.veg].map(
    (p) => ingredientById(p.id)?.name ?? p.id,
  );
  return [...picks, ...derived.sauces.map((s) => s.name)].join(", ");
}

/**
 * Allergen pills wrapped to the column, never past `maxY`.
 * @param {{ label: string; color: string }[]} items @param {number} top @param {number} maxY
 */
function pills(items, top, maxY) {
  const col = L.text;
  const px = L.size.tag;
  /** @type {Font} */
  const font = { size: px, weight: 600, family: "body" };
  const gap = px * 0.4;
  const padX = px * 0.6;
  const dot = px * 0.36;
  const textX = padX + dot * 2 + px * 0.4;
  const h = px * 1.6;
  let x = col.x;
  let y = top;
  let out = "";
  for (const t of items) {
    const label = fit(t.label, font, col.w - textX - padX);
    const w = textX + measureText(label, font) + padX;
    if (x > col.x && x + w > col.x + col.w) {
      x = col.x;
      y += h + gap;
    }
    if (y + h > maxY) break;
    out +=
      `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(h / 2)}" fill="${COLOR.card}" stroke="${t.color}" stroke-width="${f(Math.max(2, px * 0.1))}"/>` +
      `<circle cx="${f(x + padX + dot)}" cy="${f(y + h / 2)}" r="${f(dot)}" fill="${t.color}"/>` +
      text(x + textX, y + h / 2 + px * 0.36, font, COLOR.ink, label);
    x += w + gap;
  }
  return out;
}

/**
 * @typedef {object} CardContent
 * @property {Bowl} bowl the bowl drawn on the left (an empty bowl draws just the bowl and linen)
 * @property {string} title
 * @property {string | null} body brand text, or null for a bowl card: the bowl's ingredients,
 *   kcal / P / C / F and allergen tags, as the browser card prints them
 * @property {DerivedBowl | null} derived needed for a bowl card; null draws the bowl without sauce
 *   (a fallback's sample bowl has none, and an unsauced bowl cannot be derived)
 * @property {string} host printed at the bottom; nothing when empty
 */

/** renderBowlSvg reads only `sauces` from the derived bowl. */
const NO_SAUCE = /** @type {DerivedBowl} */ (/** @type {unknown} */ ({ sauces: [] }));

/** @param {CardContent} c @returns {Promise<string>} */
export async function cardSvg(c) {
  const imageData = await inlineImages(bowlImageSrcs(c.bowl));
  const derived = c.derived ?? NO_SAUCE;
  const bowl = renderBowlSvg(c.bowl, derived, { size: L.bowl.w, images: "data-uri", imageData });
  const col = L.text;
  const { size } = L;
  const maxY = col.y + col.h - size.url * 1.6;
  let out = "";
  let y = col.y;

  /** @type {Font} */
  const nameFont = { size: size.name, weight: 800, family: "display" };
  for (const line of wrap(words(c.title), " ", nameFont, col.w, L.lines.name)) {
    y += size.name * 1.1;
    out += text(col.x, y, nameFont, COLOR.ink, line);
  }
  y += size.body * 0.6;
  /** @type {Font} */
  const bodyFont = { size: size.body, weight: 400, family: "body" };
  const card = c.body === null ? c.derived : null;
  if (c.body === null && !card) throw new Error("render: a bowl card needs the derived bowl");
  const body = card ? ingredientLine(c.bowl, card) : (c.body ?? "");
  for (const line of wrap(words(body), " ", bodyFont, col.w, L.lines.body)) {
    y += size.body * 1.35;
    out += text(col.x, y, bodyFont, COLOR.ink2, line);
  }

  if (card) {
    const m = roundMacros(card.macros);
    const macros = [
      `${String(m.kcal)} kcal`,
      `P ${String(m.protein)} g`,
      `C ${String(m.carbs)} g`,
      `F ${String(m.fat)} g`,
    ];
    /** @type {Font} */
    const macroFont = { size: size.macros, weight: 700, family: "body" };
    y += size.macros * 0.6;
    for (const line of wrap(macros, "   ", macroFont, col.w, 2)) {
      y += size.macros * 1.25;
      out += text(col.x, y, macroFont, COLOR.ink, line);
    }
    const list = card.allergens;
    const items = list.length
      ? list.map((a) => ({ label: ALLERGEN_LABEL[a], color: COLOR.allergen[a] }))
      : [{ label: "No major allergens", color: COLOR.ink2 }];
    out += pills(items, y + size.tag, maxY);
  }

  if (c.host) {
    /** @type {Font} */
    const urlFont = { size: size.url, weight: 800, family: "display" };
    out += text(col.x, col.y + col.h, urlFont, COLOR.accent, fit(c.host, urlFont, col.w));
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${String(PREVIEW.w)}" height="${String(PREVIEW.h)}" viewBox="0 0 ${String(PREVIEW.w)} ${String(PREVIEW.h)}">` +
    `<rect width="100%" height="100%" fill="${COLOR.surface}"/>` +
    `<g transform="translate(${String(L.bowl.x)} ${String(L.bowl.y)})">${bowl}</g>` +
    out +
    `</svg>`
  );
}
