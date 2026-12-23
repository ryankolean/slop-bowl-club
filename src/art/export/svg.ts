// The export render's bowl (spec: Sharing > Export render; C6 renderBowlSvg): the bowl's end state
// as one SVG string in "export mode": the live bowl's layers, geometry and C6 layer ids, but no goo,
// no CSS classes, no editor outlines and inline attributes only. Pure (no DOM, no React), so the
// browser cards (card.ts), the hidden video copy (dom.ts) and the Node renders (T37) share it.
// Its parts carry the same `data-layer`, `data-item` and `data-part` attributes as the live bowl, so
// the master replay can seek the DOM copy for video (T45). Plating per the brand guide (section 7):
// the base fills the bowl, one portion per topping rests on its spot, drawn back to front.
import type { Bowl, DerivedBowl, Portion } from "../../contracts/domain.ts";
import { COLOR } from "../../styles/tokens.ts";
import {
  BOTTLE_TIP,
  CONTACT_SHADOW_FILL,
  DRIZZLE_PAINT,
  STEAM_WISPS,
  TABLE_SHADOW_OPACITY,
  VECTOR_BOWL,
  baseImage,
  bowlImage,
  bowlTransform,
  contactOpacity,
  dollopGloss,
  dollopPath,
  drizzleBead,
  drizzleInks,
  drizzlePath,
  drizzleShines,
  floorPath,
  fmt,
  foodClipPath,
  frontBases,
  frontStrip,
  halfMaskPath,
  ovalOf,
  portionImage,
  poseTransform,
  restShadow,
  sauceEdge,
  seamGradient,
  spotTransform,
} from "../geometry.ts";
import {
  drawOrder,
  floorLayout,
  getArt,
  pileScale,
  placePortion,
  spotLayout,
} from "../placement.ts";
import { BOWL, MAX_SPOTS, type FloorHalf, type ManifestEntry, type Spot } from "../types.ts";

export type BowlSvgOpts = {
  /** Output width and height in pixels; the viewBox stays the C6 0 0 1000 1000. */
  size: number;
  /** "href" links images by URL (Node with a resolver, or debugging); "data-uri" inlines them. */
  images: "href" | "data-uri";
  /** Data URIs keyed by `Img.src`, required in "data-uri" mode. */
  imageData?: Record<string, string>;
};

/** Ids inside the export SVG. One export copy exists at a time, so a fixed prefix is enough. */
const ID = "sbx";

type Item =
  | {
      kind: "floor";
      layer: string;
      id: string;
      portion: Portion;
      art: ManifestEntry;
      half: FloorHalf;
    }
  | {
      kind: "spot";
      layer: string;
      id: string;
      portion: Portion;
      art: ManifestEntry;
      spot: Spot;
      /** The bowl's bases, for the strip in front of the topping's foot. */
      bases: readonly ManifestEntry[];
    };

const esc = (v: string): string =>
  v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

type Attr = string | number | undefined;

function el(name: string, attrs: Record<string, Attr>, children = ""): string {
  const a = Object.entries(attrs)
    .filter((e): e is [string, string | number] => e[1] !== undefined)
    .map(([k, v]) => ` ${k}="${esc(typeof v === "number" ? fmt(v) : v)}"`)
    .join("");
  return children ? `<${name}${a}>${children}</${name}>` : `<${name}${a}/>`;
}

/**
 * What the bowl draws, back to front: the floor halves, then the toppings by resting point. Layer ids
 * number the toppings in pick order.
 */
function items(bowl: Bowl): Item[] {
  const bases = bowl.base.slice(0, 2);
  const halves = bases.length ? floorLayout(bases.length === 1 ? 1 : 2) : [];
  const floors = bases.flatMap((pick, i): Item[] => {
    const half = halves[i]?.half;
    if (!half) return [];
    const art = getArt(pick.id);
    return [
      { kind: "floor", layer: `floor-${String(i)}`, id: pick.id, portion: pick.portion, art, half },
    ];
  });
  const picks = [...bowl.protein, ...bowl.veg].slice(0, MAX_SPOTS);
  const layout = spotLayout(picks.length);
  const baseArt = bases.map((b) => getArt(b.id));
  const spots = drawOrder(layout).flatMap((i): Item[] => {
    const at = layout[i];
    const pick = picks[i];
    if (!at || !pick) return [];
    const spot = placePortion({ itemId: pick.id, spot: at });
    const art = getArt(pick.id);
    const layer = `wedge-${String(i)}`;
    return [{ kind: "spot", layer, id: pick.id, portion: pick.portion, art, spot, bases: baseArt }];
  });
  return [...floors, ...spots];
}

function itemSrc(i: Item): string {
  return i.kind === "floor" ? baseImage(i.art).src : portionImage(i.art, i.spot.size).src;
}

/** Every image URL the bowl's SVG references, once each: what a caller inlines for "data-uri". */
export function bowlImageSrcs(bowl: Bowl): string[] {
  const vessel = bowlImage(getArt("bowl"));
  return [...new Set([...(vessel ? [vessel.src] : []), ...items(bowl).map(itemSrc)])];
}

function resolver(opts: BowlSvgOpts): (src: string) => string {
  if (opts.images === "href") return (src) => src;
  return (src) => {
    if (src.startsWith("data:")) return src;
    const data = opts.imageData?.[src];
    if (data === undefined) throw new Error(`renderBowlSvg: no image data for ${src}`);
    return data;
  };
}

function clipId(item: Item): string {
  return `${ID}-clip-${item.layer}`;
}

/** The mask that keeps one of two bases to its half, with the soft seam. */
function halfMaskSvg(id: string, half: Exclude<FloorHalf, "full">): string {
  const g = seamGradient(half);
  return el(
    "mask",
    { id, maskUnits: "userSpaceOnUse", x: 0, y: 0, width: BOWL.size, height: BOWL.size },
    el(
      "linearGradient",
      { id: `${id}-seam`, gradientUnits: "userSpaceOnUse", x1: g.x1, y1: 0, x2: g.x2, y2: 0 },
      el("stop", { offset: "0", "stop-color": "white" }) +
        el("stop", { offset: "1", "stop-color": "black" }),
    ) + el("path", { d: halfMaskPath(half), fill: `url(#${id}-seam)` }),
  );
}

/** A base, as the live bowl's `Base` draws it (layers.tsx). */
function baseSvg(item: Item & { kind: "floor" }, href: (src: string) => string): string {
  const img = baseImage(item.art);
  const half = item.half;
  const id = clipId(item);
  let shape = "";
  let attach: Record<string, Attr> = {};
  if (!img.crop && half !== "full") {
    shape = halfMaskSvg(id, half);
    attach = { mask: `url(#${id})` };
  } else if (img.crop) {
    shape = el(
      "clipPath",
      { id, clipPathUnits: "userSpaceOnUse" },
      el("path", { d: floorPath(half) }),
    );
    attach = { "clip-path": `url(#${id})` };
  }
  const image = el("image", {
    href: href(img.src),
    x: img.box.x,
    y: img.box.y,
    width: img.box.w,
    height: img.box.h,
    preserveAspectRatio: img.crop ? "xMidYMid slice" : "xMidYMid meet",
    ...attach,
    "data-part": "base-image",
  });
  return el("g", { "data-part": "base" }, shape + image);
}

/** A topping, as the live bowl's `Topping` draws it (layers.tsx), without the editor outline. */
function toppingSvg(item: Item & { kind: "spot" }, href: (src: string) => string): string {
  const scale = pileScale(item.portion);
  const img = portionImage(item.art, item.spot.size);
  const foot = img.box.w * scale;
  const [front, right] = frontBases(item.spot, foot, item.bases).map(baseImage);
  const id = clipId(item);
  const clips =
    (img.oval
      ? el("clipPath", { id, clipPathUnits: "userSpaceOnUse" }, el("ellipse", ovalOf(img.box)))
      : "") +
    (front
      ? el(
          "clipPath",
          { id: `${id}-front`, clipPathUnits: "userSpaceOnUse" },
          el("path", { d: frontStrip(foot) }),
        )
      : "") +
    (right
      ? halfMaskSvg(`${id}-front-left`, "left") + halfMaskSvg(`${id}-front-right`, "right")
      : "");
  const contact = el("ellipse", {
    ...restShadow(foot),
    fill: CONTACT_SHADOW_FILL,
    opacity: contactOpacity(item.portion),
    "data-part": "shadow",
  });
  const image = el("image", {
    href: href(img.src),
    x: img.box.x,
    y: img.box.y,
    width: img.box.w,
    height: img.box.h,
    preserveAspectRatio: img.oval ? "xMidYMid slice" : "xMidYMid meet",
    "clip-path": img.oval ? `url(#${id})` : undefined,
    "data-part": "portion-image",
  });
  const pose = el(
    "g",
    { "data-part": "pose", transform: poseTransform(item.spot.rot, scale) },
    image,
  );
  const base = (
    b: ReturnType<typeof baseImage>,
    at: { x: number; y: number },
    more: Record<string, Attr>,
  ) =>
    el("image", {
      href: href(b.src),
      ...at,
      width: b.box.w,
      height: b.box.h,
      preserveAspectRatio: b.crop ? "xMidYMid slice" : "xMidYMid meet",
      ...more,
    });
  const clip = { "clip-path": `url(#${id}-front)`, "data-part": "front" };
  const { x, y } = item.spot;
  const transform = bowlTransform(item.spot);
  let strip = "";
  if (front && right) {
    const mask = (half: string) => ({ mask: `url(#${id}-front-${half})` });
    strip = el(
      "g",
      clip,
      base(front, front.box, { transform, ...mask("left") }) +
        base(right, right.box, { transform, ...mask("right") }),
    );
  } else if (front) {
    strip = base(front, { x: front.box.x - x, y: front.box.y - y }, clip);
  }
  return el(
    "g",
    { "data-part": "spot", transform: spotTransform(item.spot) },
    (clips ? el("defs", {}, clips) : "") +
      contact +
      el("g", { "data-part": "lift" }, el("g", { "data-part": "portion" }, pose)) +
      strip,
  );
}

function itemSvg(item: Item, href: (src: string) => string): string {
  const body = item.kind === "floor" ? baseSvg(item, href) : toppingSvg(item, href);
  return el(
    "g",
    { "data-layer": item.layer, "data-item": item.id, "data-portion": item.portion },
    body,
  );
}

function glossDef(): string {
  return el(
    "radialGradient",
    { id: `${ID}-gloss`, cx: "0.38", cy: "0.32", r: "0.55" },
    el("stop", { offset: "0", "stop-color": COLOR.card, "stop-opacity": 0.55 }) +
      el("stop", { offset: "1", "stop-color": COLOR.card, "stop-opacity": 0 }),
  );
}

function defs(): string {
  return el("defs", {}, glossDef() + foodClipDef());
}

function foodClipDef(): string {
  return el(
    "clipPath",
    { id: `${ID}-food`, clipPathUnits: "userSpaceOnUse" },
    el("path", { d: foodClipPath() }),
  );
}

/** The food layers, behind the bowl's front lip. */
function foodSvg(layers: string): string {
  return el("g", { "data-part": "food", "clip-path": `url(#${ID}-food)` }, layers);
}

function surfaceSvg(): string {
  return el(
    "g",
    { "data-layer": "surface" },
    el("ellipse", { ...BOWL.shadow, fill: CONTACT_SHADOW_FILL, opacity: TABLE_SHADOW_OPACITY }),
  );
}

function bowlSvg(href: (src: string) => string): string {
  const art = getArt("bowl");
  const img = bowlImage(art);
  const V = VECTOR_BOWL;
  const line = { stroke: COLOR.artLine, "stroke-width": V.line };
  const body = img
    ? el("image", {
        href: href(img.src),
        x: img.box.x,
        y: img.box.y,
        width: img.box.w,
        height: img.box.h,
        preserveAspectRatio: "xMidYMid meet",
      })
    : el("path", { d: V.body, fill: art.dominant, ...line, "stroke-linejoin": "round" }) +
      el("ellipse", { ...V.rim, fill: art.dominant, ...line }) +
      el("ellipse", { ...V.inside, fill: COLOR.card, ...line });
  return el("g", { "data-layer": "bowl" }, body);
}

const ROUND = { fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" } as const;

/** A drizzle as the live bowl's `Drizzle` draws it (sauce.tsx), fully revealed, tip hidden. */
function drizzleSvg(color: string, index: number): string {
  const d = drizzlePath(index);
  const w = drizzleBead(index);
  const ink = drizzleInks(color);
  const P = DRIZZLE_PAINT;
  const id = (part: string) => `${ID}-sauce-${String(index)}-${part}`;
  const full = { maskUnits: "userSpaceOnUse", x: 0, y: 0, width: BOWL.size, height: BOWL.size };
  const stroke = (attrs: Record<string, Attr>) => el("path", { d, ...ROUND, ...attrs });
  const box = { x: "-10%", y: "-10%", width: "120%", height: "120%" };
  const defs = el(
    "defs",
    {},
    el(
      "mask",
      { id: id("reveal"), ...full },
      stroke({ stroke: "white", "stroke-width": w * 3, "data-part": "reveal" }),
    ) +
      el("mask", { id: id("bead"), ...full }, stroke({ stroke: "white", "stroke-width": w })) +
      el(
        "filter",
        { id: id("stain"), ...box },
        el("feMorphology", { operator: "dilate", radius: P.stainDilate }) +
          el("feGaussianBlur", { stdDeviation: P.stainBlur }),
      ) +
      el(
        "filter",
        { id: id("contact"), ...box },
        el("feGaussianBlur", { stdDeviation: P.contactBlur }),
      ),
  );
  const shift = (v: { x: number; y: number }) => `translate(${fmt(v.x)} ${fmt(v.y)})`;
  const paint =
    stroke({
      stroke: color,
      "stroke-opacity": 0.22,
      "stroke-width": w,
      filter: `url(#${id("stain")})`,
      "data-part": "stain",
    }) +
    stroke({
      stroke: COLOR.ink,
      "stroke-opacity": 0.55,
      "stroke-width": w,
      transform: shift(P.contact),
      filter: `url(#${id("contact")})`,
      "data-part": "contact",
    }) +
    stroke({
      stroke: ink.line,
      "stroke-opacity": 0.85,
      "stroke-width": w + 2 * P.outline,
      "data-part": "edge",
    }) +
    stroke({ stroke: ink.band, "stroke-width": w, "data-part": "band" }) +
    el(
      "g",
      { mask: `url(#${id("bead")})` },
      stroke({ stroke: color, "stroke-width": w, transform: shift(P.light), "data-part": "color" }),
    ) +
    el(
      "g",
      { "data-part": "highlight" },
      drizzleShines(index)
        .map((sd) =>
          el("path", {
            d: sd,
            ...ROUND,
            stroke: COLOR.card,
            "stroke-opacity": 0.9,
            "stroke-width": w * 0.2,
          }),
        )
        .join(""),
    );
  const b = BOTTLE_TIP.body;
  const tip = el(
    "g",
    { "data-part": "tip", opacity: 0 },
    el(
      "g",
      { transform: `rotate(${String(BOTTLE_TIP.turn)})` },
      el("path", { d: BOTTLE_TIP.nozzle, fill: ink.line }) +
        el("rect", {
          x: b.x,
          y: b.y,
          width: b.w,
          height: b.h,
          rx: b.r,
          fill: color,
          stroke: ink.line,
          "stroke-width": 4,
        }),
    ),
  );
  // The live bowl's tap target, kept (unpainted) because the replay tells a drizzle by it.
  return (
    defs +
    el("path", { d, fill: "none", stroke: "none", "data-part": "hit" }) +
    el("g", { mask: `url(#${id("reveal")})`, "data-part": "drizzle" }, paint) +
    tip
  );
}

function sauceSvg(s: DerivedBowl["sauces"][number], index: number, bothDollops: boolean): string {
  const edge = sauceEdge(s.color);
  let body: string;
  if (s.style === "dollop") {
    const d = dollopPath(index, bothDollops);
    body =
      el("path", {
        d,
        fill: edge,
        stroke: edge,
        "stroke-width": 8,
        "stroke-linejoin": "round",
        "data-part": "edge",
      }) +
      el("path", { d, fill: s.color, "data-part": "color" }) +
      el("ellipse", {
        ...dollopGloss(index, bothDollops),
        fill: `url(#${ID}-gloss)`,
        "data-part": "highlight",
      });
  } else {
    body = drizzleSvg(s.color, index);
  }
  return el("g", { "data-layer": `sauce-${String(index)}` }, body);
}

function steamSvg(): string {
  return el(
    "g",
    {
      "data-layer": "steam",
      fill: "none",
      stroke: COLOR.card,
      "stroke-linecap": "round",
      opacity: 0.35,
    },
    STEAM_WISPS.map((w) => el("path", { d: w.d, "stroke-width": w.width })).join(""),
  );
}

function svgRoot(opts: BowlSvgOpts, body: string): string {
  return el(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      width: opts.size,
      height: opts.size,
      viewBox: `0 0 ${String(BOWL.size)} ${String(BOWL.size)}`,
    },
    body,
  );
}

function sauceList(derived: DerivedBowl) {
  const sauces = derived.sauces.slice(0, 2);
  return { sauces, bothDollops: sauces.filter((s) => s.style === "dollop").length === 2 };
}

/** The end state of the bowl as one standalone SVG string. */
export function renderBowlSvg(bowl: Bowl, derived: DerivedBowl, opts: BowlSvgOpts): string {
  const href = resolver(opts);
  const list = items(bowl);
  const { sauces, bothDollops } = sauceList(derived);
  const stage =
    bowlSvg(href) +
    foodSvg(
      list.map((i) => itemSvg(i, href)).join("") +
        sauces.map((s, i) => sauceSvg(s, i, bothDollops)).join(""),
    ) +
    steamSvg();
  return svgRoot(opts, defs() + surfaceSvg() + el("g", { "data-part": "stage" }, stage));
}

/**
 * The same end state split into its layers in stacking order, each a standalone SVG with only the
 * defs it uses (T35b). Drawn one after the other onto one canvas they give the same bowl as
 * `renderBowlSvg`, but each draw decodes and rasterizes only one layer's photos, so a card never
 * spends one long frame on the whole bowl.
 */
export function renderBowlSvgLayers(bowl: Bowl, derived: DerivedBowl, opts: BowlSvgOpts): string[] {
  const href = resolver(opts);
  const { sauces, bothDollops } = sauceList(derived);
  const staged = (layer: string, layerDefs = "") =>
    svgRoot(opts, layerDefs + el("g", { "data-part": "stage" }, layer));
  const food = (layer: string, layerDefs = "") =>
    staged(foodSvg(layer), el("defs", {}, foodClipDef() + layerDefs));
  return [
    svgRoot(opts, surfaceSvg()),
    staged(bowlSvg(href)),
    ...items(bowl).map((i) => food(itemSvg(i, href))),
    ...sauces.map((s, i) =>
      food(sauceSvg(s, i, bothDollops), s.style === "dollop" ? glossDef() : ""),
    ),
    staged(steamSvg()),
  ];
}
