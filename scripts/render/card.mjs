// @ts-check
/// <reference types="vite/client" />
// The 1200x630 link-preview card as one SVG, for resvg. It follows the browser card's "preview"
// layout (src/art/export/card.ts): the export bowl on the left; name, ingredients, kcal / P / C / F,
// allergen tags on the right, the lockup and URL as its footer (brand guide, section 9). The browser
// draws text on a canvas; here it is SVG <text>, wrapped with resvg's own measurements.
import lockupSvg from "../../public/brand/logo-horizontal.svg?raw";
import stackedSvg from "../../public/brand/logo-stacked.svg?raw";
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

/** The lockups' own aspects (their viewBox), and how far the URL may shrink before it is cut. */
const LOCKUP_ASPECT = 620.71 / 112.13;
const URL_MIN_SCALE = 0.5;

/**
 * A logo file placed as a nested <svg> at the given box.
 * @param {string} svg @param {number} x @param {number} y @param {number} w @param {number} h
 */
function place(svg, x, y, w, h) {
  return svg
    .replace(/ width="[^"]*" height="[^"]*"/, "")
    .replace("<svg ", `<svg x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" `);
}

/** The stacked lockup's aspect, read from its viewBox. */
function aspect(/** @type {string} */ svg) {
  const [, , w = 1, h = 1] = (/viewBox="([^"]+)"/.exec(svg)?.[1] ?? "").split(" ").map(Number);
  return w / h;
}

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
  const font = { size: px, weight: 700, family: "body" };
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
 * @property {Bowl} bowl the bowl drawn on the left (an empty bowl draws just the bowl on its table shadow)
 * @property {string} title
 * @property {string | null} body brand text, or null for a bowl card: the bowl's ingredients,
 *   kcal / P / C / F and allergen tags, as the browser card prints them
 * @property {DerivedBowl | null} derived needed for a bowl card; null draws the bowl without sauce
 *   (a fallback's sample bowl has none, and an unsauced bowl cannot be derived)
 * @property {string} host the site host; the footer prints it with `path`. No URL when empty
 * @property {string} [path] the link's path, so the image carries the full URL (brand guide)
 * @property {boolean} [stacked] the home card: the stacked lockup heads the column, no title
 */

/**
 * The footer: the horizontal lockup bottom-left and the URL bottom-right in 700 ink-2, on a row of
 * its own above the lockup when it does not fit beside it. Mirrors the browser card's footer.
 * The home card heads its column with the stacked lockup, so its footer is the URL alone.
 * @param {string} url @param {boolean} lockup @returns {{ svg: string; top: number }}
 */
function footer(url, lockup) {
  const col = L.text;
  const px = L.size.url;
  const lockH = px * 1.4;
  const lockW = lockup ? lockH * LOCKUP_ASPECT : 0;
  const bottom = col.y + col.h;
  let svg = lockup ? place(lockupSvg, col.x, bottom - lockH, lockW, lockH) : "";
  let top = bottom - lockH;
  if (!url) return { svg, top };
  /** @param {number} avail */
  const sized = (avail) => {
    for (let s = px; s >= px * URL_MIN_SCALE; s -= 1) {
      if (measureText(url, { size: s, weight: 700, family: "body" }) <= avail) return s;
    }
    return 0;
  };
  const right = col.x + col.w;
  /** @param {number} y @param {number} s @param {string} t */
  const end = (y, s, t) =>
    text(right, y, { size: s, weight: 700, family: "body" }, COLOR.ink2, t).replace(
      "<text ",
      '<text text-anchor="end" ',
    );
  const one = sized(col.w - lockW - px);
  if (one >= px * 0.75) {
    svg += end(bottom - lockH * 0.3, one, url);
  } else {
    const own = sized(col.w) || px * URL_MIN_SCALE;
    const y = bottom - lockH - own * 0.6;
    svg += end(y, own, fit(url, { size: own, weight: 700, family: "body" }, col.w));
    top = y - own;
  }
  return { svg, top };
}

/** renderBowlSvg reads only `sauces` from the derived bowl. */
const NO_SAUCE = /** @type {DerivedBowl} */ (/** @type {unknown} */ ({ sauces: [] }));

/** @param {CardContent} c @returns {Promise<string>} */
export async function cardSvg(c) {
  const imageData = await inlineImages(bowlImageSrcs(c.bowl));
  const derived = c.derived ?? NO_SAUCE;
  const bowl = renderBowlSvg(c.bowl, derived, { size: L.bowl.w, images: "data-uri", imageData });
  const col = L.text;
  const { size } = L;
  const foot = footer(c.host ? `${c.host}${c.path ?? ""}` : "", !c.stacked);
  const maxY = foot.top - size.url * 0.6;
  let out = foot.svg;
  let y = col.y;

  if (c.stacked) {
    const w = col.w * 0.6;
    const h = w / aspect(stackedSvg);
    out += place(stackedSvg, col.x, y, w, h);
    y += h + size.body * 0.4;
  } else {
    /** @type {Font} */
    const nameFont = { size: size.name, weight: 900, family: "display" };
    for (const line of wrap(words(c.title), " ", nameFont, col.w, L.lines.name)) {
      y += size.name * 1.1;
      out += text(col.x, y, nameFont, COLOR.ink, line);
    }
  }
  y += size.body * 0.6;
  /** @type {Font} */
  const bodyFont = c.stacked
    ? { size: size.name * 0.7, weight: 800, family: /** @type {const} */ ("display") }
    : { size: size.body, weight: 400, family: /** @type {const} */ ("body") };
  const card = c.body === null ? c.derived : null;
  if (c.body === null && !card) throw new Error("render: a bowl card needs the derived bowl");
  const body = card ? ingredientLine(c.bowl, card) : (c.body ?? "");
  for (const line of wrap(words(body), " ", bodyFont, col.w, L.lines.body)) {
    y += bodyFont.size * 1.35;
    out += text(col.x, y, bodyFont, c.stacked ? COLOR.ink : COLOR.ink2, line);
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
    /** @type {Font} */
    const approxFont = { size: size.macros, weight: 400, family: "body" };
    const approx = "approx.";
    const space = size.macros * 0.4;
    y += size.macros * 0.6;
    const lines = wrap(macros, "   ", macroFont, col.w, 2);
    const lastW = measureText(lines.at(-1) ?? "", macroFont);
    const same = lastW + space + measureText(approx, approxFont) <= col.w;
    for (const line of lines) {
      y += size.macros * 1.25;
      out += text(col.x, y, macroFont, COLOR.ink, line);
    }
    if (same) out += text(col.x + lastW + space, y, approxFont, COLOR.ink2, approx);
    else {
      y += size.macros * 1.25;
      out += text(col.x, y, approxFont, COLOR.ink2, approx);
    }
    const list = card.allergens;
    const items = list.length
      ? list.map((a) => ({ label: ALLERGEN_LABEL[a], color: COLOR.allergen[a] }))
      : [{ label: "No major allergens", color: COLOR.ink2 }];
    out += pills(items, y + size.tag, maxY);
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${String(PREVIEW.w)}" height="${String(PREVIEW.h)}" viewBox="0 0 ${String(PREVIEW.w)} ${String(PREVIEW.h)}">` +
    `<rect width="100%" height="100%" fill="${COLOR.surface}"/>` +
    `<g transform="translate(${String(L.bowl.x)} ${String(L.bowl.y)})">${bowl}</g>` +
    out +
    `</svg>`
  );
}
