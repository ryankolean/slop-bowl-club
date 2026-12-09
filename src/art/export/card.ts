// Image cards (spec: Sharing > Image cards, Export render; C6 renderCard): the bowl's end state
// rasterized from the export SVG with data-URI photos, then the name, ingredients, kcal / P / C / F,
// allergen tags with their legend strip and the site URL drawn on the canvas in the site font.
// Story 1080x1920 and square 1080x1080 are PNG; the 1200x630 link preview is JPEG. Browser only.
// Type, footer and alignment follow the brand guide's section 9 (Share card, OG and video end card).
import { ALLERGENS, ROUTES, SITE_ORIGIN } from "../../contracts/constants.ts";
import type { Allergen, Bowl, DerivedBowl } from "../../contracts/domain.ts";
import { ingredientById } from "../../data/index.ts";
import { encode } from "../../lib/codec.ts";
import { roundMacros } from "../../lib/macros.ts";
import { addBrandFonts } from "../../styles/fonts.ts";
import { COLOR, FONT } from "../../styles/tokens.ts";
import { inlineImages } from "./images.ts";
import { canvasBlob, drawSvgLayers, exportCanvas, nextTask } from "./raster.ts";
import { bowlImageSrcs, renderBowlSvgLayers } from "./svg.ts";

export type CardKind = "story" | "square" | "preview";

/** Cream for the cards; ink for the video's end card (brand guide, section 9). */
export type CardTheme = "cream" | "ink";

/** `lockup` is a served file (public/brand/), fetched when a card renders: bundled, the logo
    outlines landed in a chunk the builder loads first and slowed its first paint. */
type Palette = { ground: string; text: string; muted: string; lockup: string; lockupScale: number };

const PALETTES: Readonly<Record<CardTheme, Palette>> = {
  cream: {
    ground: COLOR.surface,
    text: COLOR.ink,
    muted: COLOR.ink2,
    lockup: "/brand/logo-horizontal.svg",
    lockupScale: 1.4,
  },
  // The reversed stacked lockup takes the footer lockup's place; every word is cream.
  ink: {
    ground: COLOR.ink,
    text: COLOR.surface,
    muted: COLOR.surface,
    lockup: "/brand/logo-stacked-reverse.svg",
    lockupScale: 3.5,
  },
};

type Box = { x: number; y: number; w: number; h: number };
type Layout = {
  w: number;
  h: number;
  bowl: Box;
  /** The text column; the footer (lockup and URL) sits at its bottom edge. */
  text: Box;
  /** Story centers its stack under the bowl; square and preview set it left in their column. */
  align: "left" | "center";
  pal: Palette;
  size: { name: number; body: number; macros: number; tag: number; url: number };
  lines: { name: number; body: number };
  legend: boolean;
  type: "image/png" | "image/jpeg";
};

const LAYOUTS: Readonly<Record<CardKind, Omit<Layout, "pal">>> = {
  story: {
    w: 1080,
    h: 1920,
    bowl: { x: 72, y: 96, w: 936, h: 936 },
    text: { x: 72, y: 1088, w: 936, h: 760 },
    size: { name: 76, body: 34, macros: 42, tag: 30, url: 36 },
    lines: { name: 2, body: 3 },
    legend: true,
    align: "center",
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
    align: "left",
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
    align: "left",
    type: "image/jpeg",
  },
};

/** The link preview's JPEG quality (spec: Upload guards, about 80). */
const PREVIEW_QUALITY = 0.8;
const FONT_WAIT_MS = 2000;
/** The weights the card draws: canvas text never triggers a webfont load on its own. */
const CARD_WEIGHTS = [400, 700, 900] as const;
/** The URL shrinks to fit, but never below this share of its size; then it is cut. */
const URL_MIN_SCALE = 0.5;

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
  // A first visit registers the face late (src/styles/fonts.ts); a card asked for sooner needs it now.
  addBrandFonts();
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    Promise.all(CARD_WEIGHTS.map((w) => document.fonts.load(font(w, 16, FONT.display)))).then(
      () => document.fonts.ready,
    ),
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, FONT_WAIT_MS);
    }),
  ]);
  clearTimeout(timer);
}

/** The bowl's full link without the scheme: host and path, so the image works without its caption. */
function cardUrl(bowl: Bowl): string {
  // `||`: an empty VITE_SITE_ORIGIN must fall back too.
  const origin = SITE_ORIGIN || location.origin;
  const host = origin.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return `${host}${ROUTES.share.replace(":code", encode(bowl))}`;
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

/** Lays items of the given widths into rows no wider than the column; each row's x offset follows `align`. */
function rows(widths: number[], col: Box, gap: number, align: Layout["align"]) {
  const out: { start: number; end: number; x: number }[] = [];
  let start = 0;
  let w = 0;
  const close = (end: number) => {
    out.push({ start, end, x: col.x + (align === "center" ? (col.w - w) / 2 : 0) });
  };
  widths.forEach((iw, i) => {
    if (i > start && w + gap + iw > col.w) {
      close(i);
      start = i;
      w = iw;
      return;
    }
    w += (i > start ? gap : 0) + iw;
  });
  if (widths.length > start) close(widths.length);
  return out;
}

/** The bowl's allergen tags, wrapped to the column, never past `maxY`. Returns the y below them. */
function tags(
  ctx: CanvasRenderingContext2D,
  list: Allergen[],
  l: Layout,
  top: number,
  maxY: number,
  px: number,
) {
  const items = list.length
    ? list.map((a) => ({ label: ALLERGEN_LABEL[a], color: COLOR.allergen[a] }))
    : [{ label: "No major allergens", color: COLOR.ink2 }];
  const gap = px * 0.4;
  ctx.font = font(700, px, FONT.body);
  const h = px * 1.6;
  let y = top;
  for (const row of rows(
    items.map((t) => pillBox(ctx, t.label, px).w),
    l.text,
    gap,
    l.align,
  )) {
    if (y + h > maxY) return y - gap;
    let x = row.x;
    for (const t of items.slice(row.start, row.end))
      x += pill(ctx, x, y, t.label, t.color, px) + gap;
    y += h + gap;
  }
  return y - gap;
}

/** All nine allergens with their colors, the bowl's at full strength: the key to the tags. */
function legend(
  ctx: CanvasRenderingContext2D,
  present: Allergen[],
  l: Layout,
  top: number,
  maxY: number,
  px: number,
) {
  const size = Math.round(px * 0.7);
  ctx.font = font(400, size, FONT.body);
  const gap = size * 0.9;
  const widths = ALLERGENS.map((a) => size * 1.1 + ctx.measureText(ALLERGEN_LABEL[a]).width);
  let y = top;
  for (const row of rows(widths, l.text, gap, l.align)) {
    if (y > maxY) return;
    let x = row.x;
    for (const [i, a] of ALLERGENS.entries()) {
      if (i < row.start || i >= row.end) continue;
      ctx.globalAlpha = present.includes(a) ? 1 : 0.45;
      ctx.beginPath();
      ctx.arc(x + size * 0.35, y - size * 0.35, size * 0.35, 0, 2 * Math.PI);
      ctx.fillStyle = COLOR.allergen[a];
      ctx.fill();
      ctx.fillStyle = l.pal.muted;
      ctx.fillText(ALLERGEN_LABEL[a], x + size * 1.1, y);
      ctx.globalAlpha = 1;
      x += (widths[i] ?? 0) + gap;
    }
    y += size * 1.6;
  }
}

/** One text line at the column's alignment. */
function line(ctx: CanvasRenderingContext2D, l: Layout, text: string, y: number) {
  const col = l.text;
  ctx.textAlign = l.align;
  ctx.fillText(text, l.align === "center" ? col.x + col.w / 2 : col.x, y);
  ctx.textAlign = "left";
}

/** kcal / P / C / F in 700, then "approx." in 400 ink-2, on the same line where it fits. */
function macros(ctx: CanvasRenderingContext2D, l: Layout, derived: DerivedBowl, top: number) {
  const col = l.text;
  const px = l.size.macros;
  const m = roundMacros(derived.macros);
  const units = [
    `${String(m.kcal)} kcal`,
    `P ${String(m.protein)} g`,
    `C ${String(m.carbs)} g`,
    `F ${String(m.fat)} g`,
  ];
  const approx = "approx.";
  const bold = font(700, px, FONT.body);
  const light = font(400, px, FONT.body);
  ctx.font = light;
  const approxW = ctx.measureText(approx).width;
  ctx.font = bold;
  const lines = wrap(ctx, units, "   ", col.w, 2);
  const lastW = ctx.measureText(lines.at(-1) ?? "").width;
  const space = px * 0.4;
  const same = lastW + space + approxW <= col.w;
  let y = top;
  lines.forEach((text, i) => {
    y += px * 1.25;
    const isLast = i === lines.length - 1;
    ctx.font = bold;
    const w = ctx.measureText(text).width + (isLast && same ? space + approxW : 0);
    const x = l.align === "center" ? col.x + (col.w - w) / 2 : col.x;
    ctx.fillStyle = l.pal.text;
    ctx.fillText(text, x, y);
    if (isLast && same) {
      ctx.font = light;
      ctx.fillStyle = l.pal.muted;
      ctx.fillText(approx, x + w - approxW, y);
    }
  });
  if (!same) {
    y += px * 1.25;
    ctx.font = light;
    ctx.fillStyle = l.pal.muted;
    line(ctx, l, approx, y);
  }
  return y;
}

/**
 * The footer: the horizontal lockup bottom-left and the full URL bottom-right in 700 ink-2. Where
 * the URL does not fit beside the lockup, it takes a row of its own above it. Returns the top of
 * the footer, the limit for everything above.
 */
function footer(ctx: CanvasRenderingContext2D, l: Layout, url: string, lockup: HTMLImageElement) {
  const col = l.text;
  const px = l.size.url;
  const lockH = px * l.pal.lockupScale;
  const lockW = (lockH * lockup.naturalWidth) / lockup.naturalHeight;
  const bottom = col.y + col.h;
  ctx.drawImage(lockup, col.x, bottom - lockH, lockW, lockH);
  const beside = col.w - lockW - px;
  const sized = (avail: number) => {
    for (let s = px; s >= px * URL_MIN_SCALE; s -= 1) {
      ctx.font = font(700, s, FONT.body);
      if (ctx.measureText(url).width <= avail) return s;
    }
    return 0;
  };
  ctx.fillStyle = l.pal.muted;
  ctx.textAlign = "right";
  const right = col.x + col.w;
  let top = bottom - lockH;
  const one = sized(beside);
  if (one >= px * 0.75) {
    ctx.font = font(700, one, FONT.body);
    ctx.fillText(url, right, bottom - px * 0.4);
  } else {
    const own = sized(col.w) || px * URL_MIN_SCALE;
    ctx.font = font(700, own, FONT.body);
    const y = bottom - lockH - own * 0.6;
    ctx.fillText(fit(ctx, url, col.w), right, y);
    top = y - own;
  }
  ctx.textAlign = "left";
  return top;
}

function drawText(
  ctx: CanvasRenderingContext2D,
  l: Layout,
  bowl: Bowl,
  derived: DerivedBowl,
  lockup: HTMLImageElement,
) {
  const col = l.text;
  const { size } = l;
  // Everything above the footer, with a gap.
  const maxY = footer(ctx, l, cardUrl(bowl), lockup) - size.url * 0.6;
  let y = col.y;
  ctx.fillStyle = l.pal.text;
  ctx.font = font(900, size.name, FONT.display);
  for (const text of wrap(ctx, words(derived.name), " ", col.w, l.lines.name)) {
    y += size.name * 1.1;
    line(ctx, l, text, y);
  }
  y += size.body * 0.6;
  ctx.font = font(400, size.body, FONT.body);
  ctx.fillStyle = l.pal.muted;
  for (const text of wrap(ctx, words(ingredientLine(bowl, derived)), " ", col.w, l.lines.body)) {
    y += size.body * 1.35;
    line(ctx, l, text, y);
  }
  y = macros(ctx, l, derived, y + size.macros * 0.6);
  y = tags(ctx, derived.allergens, l, y + size.tag, maxY, size.tag);
  if (l.legend) legend(ctx, derived.allergens, l, y + size.tag * 1.6, maxY, size.tag);
}

/** A same-origin image, decoded and ready for `drawImage` (it never taints the canvas). */
async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

/** Render one card. Throws when an asset cannot load, so the caller can show its Retry toast. */
export async function renderCard(
  kind: CardKind,
  bowl: Bowl,
  derived: DerivedBowl,
  theme: CardTheme = "cream",
): Promise<Blob> {
  const l: Layout = { ...LAYOUTS[kind], pal: PALETTES[theme] };
  const [imageData, lockup] = await Promise.all([
    inlineImages(bowlImageSrcs(bowl)),
    loadImage(l.pal.lockup),
    fontsReady(),
  ]);
  const layers = renderBowlSvgLayers(bowl, derived, {
    size: l.bowl.w,
    images: "data-uri",
    imageData,
  });
  const { canvas, ctx } = exportCanvas(l.w, l.h);
  ctx.fillStyle = l.pal.ground;
  ctx.fillRect(0, 0, l.w, l.h);
  // The bowl one layer per task, then the text in a task of its own (T35b): no step is a long frame.
  await drawSvgLayers(ctx, layers, l.bowl);
  drawText(ctx, l, bowl, derived, lockup);
  await nextTask();
  return canvasBlob(canvas, l.type, l.type === "image/jpeg" ? PREVIEW_QUALITY : undefined);
}
