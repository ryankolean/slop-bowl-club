// Image cards (spec: Sharing > Image cards, Export render; C6 renderCard): the bowl's end state
// rasterized from the export SVG with data-URI photos, then the name, ingredients, kcal / P / C / F,
// allergen tags with their legend strip and the site URL drawn on the canvas in the site font.
// Story 1080x1920 and square 1080x1080 are PNG; the 1200x630 link preview is JPEG. Browser only.
import { ALLERGENS, SITE_ORIGIN } from "../../contracts/constants.ts";
import type { Allergen, Bowl, DerivedBowl } from "../../contracts/domain.ts";
import { ingredientById } from "../../data/index.ts";
import { roundMacros } from "../../lib/macros.ts";
import { COLOR, FONT } from "../../styles/tokens.ts";
import { inlineImages } from "./images.ts";
import { canvasBlob, drawSvgLayers, nextTask } from "./raster.ts";
import { bowlImageSrcs, renderBowlSvgLayers } from "./svg.ts";

export type CardKind = "story" | "square" | "preview";

type Box = { x: number; y: number; w: number; h: number };
type Layout = {
  w: number;
  h: number;
  bowl: Box;
  /** The text column; the URL sits at its bottom edge. */
  text: Box;
  size: { name: number; body: number; macros: number; tag: number; url: number };
  lines: { name: number; body: number };
  legend: boolean;
  type: "image/png" | "image/jpeg";
};

const LAYOUTS: Readonly<Record<CardKind, Layout>> = {
  story: {
    w: 1080,
    h: 1920,
    bowl: { x: 72, y: 96, w: 936, h: 936 },
    text: { x: 72, y: 1088, w: 936, h: 760 },
    size: { name: 76, body: 34, macros: 42, tag: 30, url: 36 },
    lines: { name: 2, body: 3 },
    legend: true,
    type: "image/png",
  },
  square: {
    w: 1080,
    h: 1080,
    bowl: { x: 40, y: 200, w: 560, h: 560 },
    text: { x: 632, y: 72, w: 408, h: 936 },
    size: { name: 52, body: 26, macros: 30, tag: 24, url: 28 },
    lines: { name: 3, body: 6 },
    legend: true,
    type: "image/png",
  },
  preview: {
    w: 1200,
    h: 630,
    bowl: { x: 30, y: 30, w: 570, h: 570 },
    text: { x: 640, y: 56, w: 520, h: 518 },
    size: { name: 54, body: 26, macros: 32, tag: 24, url: 28 },
    lines: { name: 2, body: 3 },
    legend: false,
    type: "image/jpeg",
  },
};

/** The link preview's JPEG quality (spec: Upload guards, about 80). */
const PREVIEW_QUALITY = 0.8;
const FONT_WAIT_MS = 2000;

const ALLERGEN_LABEL: Readonly<Record<Allergen, string>> = {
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

/** Wait for the site font, but never longer than 2 s (spec: Empty, loading and error states). */
async function fontsReady(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    document.fonts.ready.then(() => undefined),
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, FONT_WAIT_MS);
    }),
  ]);
  clearTimeout(timer);
}

function siteHost(): string {
  // `||`: an empty VITE_SITE_ORIGIN must fall back too.
  const origin = SITE_ORIGIN || location.origin;
  return origin.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

function ingredientLine(bowl: Bowl, derived: DerivedBowl): string {
  const picks = [...bowl.base, ...bowl.protein, ...bowl.veg].map(
    (p) => ingredientById(p.id)?.name ?? p.id,
  );
  return [...picks, ...derived.sauces.map((s) => s.name)].join(", ");
}

/** `text`, cut to fit `width` with an ellipsis when it is too wide. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number, more = false): string {
  if (!more && ctx.measureText(text).width <= width) return text;
  let s = text;
  while (s && ctx.measureText(`${s}…`).width > width) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

/**
 * Greedy wrap of `units` (words, or whole macro labels) joined by `sep`, breaking only between
 * units. At most `max` lines; the last one ends in an ellipsis when units are left over.
 */
export function wrap(
  ctx: CanvasRenderingContext2D,
  units: string[],
  sep: string,
  width: number,
  max: number,
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const unit of units) {
    const next = line ? `${line}${sep}${unit}` : unit;
    if (ctx.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    if (lines.length === max) {
      lines[max - 1] = fit(ctx, lines[max - 1] ?? "", width, true);
      return lines;
    }
    line = fit(ctx, unit, width);
  }
  if (line) lines.push(line);
  return lines;
}

const words = (text: string): string[] => text.split(/\s+/).filter(Boolean);

function font(weight: number, px: number, family: string): string {
  return `${String(weight)} ${String(px)}px ${family}`;
}

/** Pill metrics at text size `px`: one source for measuring and drawing. */
function pillBox(ctx: CanvasRenderingContext2D, label: string, px: number) {
  const padX = px * 0.6;
  const dot = px * 0.36;
  const textX = padX + dot * 2 + px * 0.4;
  return { padX, dot, textX, w: textX + ctx.measureText(label).width + padX, h: px * 1.6 };
}

function pill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  color: string,
  px: number,
): number {
  const b = pillBox(ctx, label, px);
  ctx.beginPath();
  ctx.roundRect(x, y, b.w, b.h, b.h / 2);
  ctx.fillStyle = COLOR.card;
  ctx.fill();
  ctx.lineWidth = Math.max(2, px * 0.1);
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + b.padX + b.dot, y + b.h / 2, b.dot, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = COLOR.ink;
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + b.textX, y + b.h / 2);
  ctx.textBaseline = "alphabetic";
  return b.w;
}

/** The bowl's allergen tags, wrapped to the column, never past `maxY`. Returns the y below them. */
function tags(
  ctx: CanvasRenderingContext2D,
  list: Allergen[],
  col: Box,
  top: number,
  maxY: number,
  px: number,
) {
  const items = list.length
    ? list.map((a) => ({ label: ALLERGEN_LABEL[a], color: COLOR.allergen[a] }))
    : [{ label: "No major allergens", color: COLOR.ink2 }];
  const gap = px * 0.4;
  let x = col.x;
  let y = top;
  ctx.font = font(600, px, FONT.body);
  for (const t of items) {
    const b = pillBox(ctx, t.label, px);
    if (x > col.x && x + b.w > col.x + col.w) {
      x = col.x;
      y += b.h + gap;
    }
    if (y + b.h > maxY) return y - gap;
    x += pill(ctx, x, y, t.label, t.color, px) + gap;
  }
  return y + px * 1.6;
}

/** All nine allergens with their colors, the bowl's at full strength: the key to the tags. */
function legend(
  ctx: CanvasRenderingContext2D,
  present: Allergen[],
  col: Box,
  top: number,
  maxY: number,
  px: number,
) {
  const size = Math.round(px * 0.7);
  ctx.font = font(500, size, FONT.body);
  const gap = size * 0.9;
  let x = col.x;
  let y = top;
  for (const a of ALLERGENS) {
    const label = ALLERGEN_LABEL[a];
    const w = size * 1.1 + ctx.measureText(label).width;
    if (x > col.x && x + w > col.x + col.w) {
      x = col.x;
      y += size * 1.6;
    }
    if (y > maxY) return;
    ctx.globalAlpha = present.includes(a) ? 1 : 0.45;
    ctx.beginPath();
    ctx.arc(x + size * 0.35, y - size * 0.35, size * 0.35, 0, 2 * Math.PI);
    ctx.fillStyle = COLOR.allergen[a];
    ctx.fill();
    ctx.fillStyle = COLOR.ink2;
    ctx.fillText(label, x + size * 1.1, y);
    ctx.globalAlpha = 1;
    x += w + gap;
  }
}

function drawText(ctx: CanvasRenderingContext2D, l: Layout, bowl: Bowl, derived: DerivedBowl) {
  const col = l.text;
  const { size } = l;
  // Everything above the URL line, with a gap.
  const maxY = col.y + col.h - size.url * 1.6;
  let y = col.y;
  ctx.fillStyle = COLOR.ink;
  ctx.font = font(800, size.name, FONT.display);
  for (const line of wrap(ctx, words(derived.name), " ", col.w, l.lines.name)) {
    y += size.name * 1.1;
    ctx.fillText(line, col.x, y);
  }
  y += size.body * 0.6;
  ctx.font = font(400, size.body, FONT.body);
  ctx.fillStyle = COLOR.ink2;
  for (const line of wrap(ctx, words(ingredientLine(bowl, derived)), " ", col.w, l.lines.body)) {
    y += size.body * 1.35;
    ctx.fillText(line, col.x, y);
  }
  const m = roundMacros(derived.macros);
  const macros = [
    `${String(m.kcal)} kcal`,
    `P ${String(m.protein)} g`,
    `C ${String(m.carbs)} g`,
    `F ${String(m.fat)} g`,
  ];
  ctx.font = font(700, size.macros, FONT.body);
  ctx.fillStyle = COLOR.ink;
  y += size.macros * 0.6;
  for (const line of wrap(ctx, macros, "   ", col.w, 2)) {
    y += size.macros * 1.25;
    ctx.fillText(line, col.x, y);
  }
  y = tags(ctx, derived.allergens, col, y + size.tag, maxY, size.tag);
  if (l.legend) legend(ctx, derived.allergens, col, y + size.tag * 1.6, maxY, size.tag);
  ctx.font = font(800, size.url, FONT.display);
  ctx.fillStyle = COLOR.accent;
  ctx.fillText(fit(ctx, siteHost(), col.w), col.x, col.y + col.h);
}

/** Render one card. Throws when an asset cannot load, so the caller can show its Retry toast. */
export async function renderCard(kind: CardKind, bowl: Bowl, derived: DerivedBowl): Promise<Blob> {
  const l = LAYOUTS[kind];
  const [imageData] = await Promise.all([inlineImages(bowlImageSrcs(bowl)), fontsReady()]);
  const layers = renderBowlSvgLayers(bowl, derived, {
    size: l.bowl.w,
    images: "data-uri",
    imageData,
  });
  const canvas = document.createElement("canvas");
  canvas.width = l.w;
  canvas.height = l.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("renderCard: no 2D canvas");
  ctx.fillStyle = COLOR.surface;
  ctx.fillRect(0, 0, l.w, l.h);
  // The bowl one layer per task, then the text in a task of its own (T35b): no step is a long frame.
  await drawSvgLayers(ctx, layers, l.bowl);
  drawText(ctx, l, bowl, derived);
  await nextTask();
  return canvasBlob(canvas, l.type, l.type === "image/jpeg" ? PREVIEW_QUALITY : undefined);
}
