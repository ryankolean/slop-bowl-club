// @ts-check
// Text for the Node renders. resvg draws SVG <text> with the fonts it is given and cannot report
// a single element's width, so wrapping measures each candidate line on its own with getBBox. The
// fonts are the site's own (./fonts), else a short list of system files (DejaVu or Liberation on
// Linux, Arial on macOS): loading every system font per measurement costs most of a second.
import { existsSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";

/** The brand face's Latin subsets, as TTF because resvg reads no WOFF2 (brand guide, Typography). */
const brand = (/** @type {number} */ w) =>
  new URL(`./fonts/m-plus-rounded-1c-latin-${String(w)}.ttf`, import.meta.url).pathname;

/** Font files per family, in order of preference; the system ones are fallbacks. */
const CANDIDATES = [
  { family: "M PLUS Rounded 1c", files: [400, 700, 800, 900].map(brand) },
  {
    family: "DejaVu Sans",
    files: [
      "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
      "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ],
  },
  {
    family: "Liberation Sans",
    files: [
      "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
      "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ],
  },
  {
    family: "Arial",
    files: [
      "/System/Library/Fonts/Supplemental/Arial.ttf",
      "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    ],
  },
];

const found = CANDIDATES.find((c) => c.files.every((f) => existsSync(f)));

/** The resvg font options every render shares. Without a known file, fall back to every system font. */
export const FONT_OPTIONS = found
  ? {
      fontFiles: found.files,
      loadSystemFonts: false,
      defaultFontFamily: found.family,
      sansSerifFamily: found.family,
    }
  : { loadSystemFonts: true };

const FAMILY = found ? `'${found.family}', sans-serif` : "sans-serif";

/** @typedef {{ size: number; weight: number; family: "display" | "body" }} Font */

/** @param {string} v */
export const xml = (v) =>
  v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** @param {Font} font */
export function fontAttrs(font) {
  return `font-family="${FAMILY}" font-size="${String(font.size)}" font-weight="${String(font.weight)}"`;
}

/** @type {Map<string, number>} */
const widths = new Map();

/**
 * Drawn width of `text` in pixels. Spaces are preserved, as the cards draw them. Throws when no
 * font draws a visible string, so a host without usable fonts fails the build instead of
 * shipping cards with no text.
 * @param {string} text @param {Font} font
 */
export function measureText(text, font) {
  const id = `${String(font.size)}|${String(font.weight)}|${text}`;
  const hit = widths.get(id);
  if (hit !== undefined) return hit;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="${String(font.size * 2)}"><text x="0" y="${String(font.size * 1.5)}" ${fontAttrs(font)} xml:space="preserve">${xml(text)}</text></svg>`;
  const box = new Resvg(svg, { font: FONT_OPTIONS }).getBBox();
  const w = box ? box.x + box.width : 0;
  if (w === 0 && text.trim()) throw new Error(`render: no font drew "${text}"`);
  widths.set(id, w);
  return w;
}

/**
 * `text`, cut to fit `width` with an ellipsis when it is too wide (or always, with `more`).
 * @param {string} text @param {Font} font @param {number} width @param {boolean} [more]
 */
export function fit(text, font, width, more = false) {
  if (!more && measureText(text, font) <= width) return text;
  let s = text;
  while (s && measureText(`${s}…`, font) > width) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

/**
 * Greedy wrap of `units` joined by `sep`, breaking only between units; at most `max` lines, the
 * last one ending in an ellipsis when units are left over. Mirrors the browser card's wrap.
 * @param {string[]} units @param {string} sep @param {Font} font @param {number} width @param {number} max
 * @returns {string[]}
 */
export function wrap(units, sep, font, width, max) {
  /** @type {string[]} */
  const lines = [];
  let line = "";
  for (const unit of units) {
    const next = line ? `${line}${sep}${unit}` : unit;
    if (measureText(next, font) <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    if (lines.length === max) {
      lines[max - 1] = fit(lines[max - 1] ?? "", font, width, true);
      return lines;
    }
    line = fit(unit, font, width);
  }
  if (line) lines.push(line);
  return lines;
}

/** @param {string} text */
export const words = (text) => text.split(/\s+/).filter(Boolean);
