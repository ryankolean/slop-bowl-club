// The export render's bowl (spec: Sharing > Export render; C6 renderBowlSvg): the bowl's end state
// as one SVG string in "export mode": the live bowl's layers, geometry and C6 layer ids, but no goo,
// no CSS classes, no editor outlines and inline attributes only. Pure (no DOM, no React), so the
// browser cards (card.ts), the hidden video copy (dom.ts) and the Node renders (T37) share it.
// Its parts carry the same `data-layer`, `data-item` and `data-part` attributes as the live bowl, so
// the master replay can seek the DOM copy for video (T45).
import type { Bowl, DerivedBowl, Form, Pick, Portion } from "../../contracts/domain.ts";
import { ingredientById } from "../../data/index.ts";
import { COLOR } from "../../styles/tokens.ts";
import {
  DOLLOP_R,
  FLOOR_BOX,
  HIGHLIGHT_SHIFT,
  PILE_SHADOW,
  SAUCE_STROKE,
  STEAM_WISPS,
  dollopCenter,
  dollopPath,
  drizzlePath,
  floorCentroid,
  floorPath,
  fmt,
  frameId,
  pieceSize,
  pieceTransform,
  pileImage,
  sauceEdge,
  scaleAround,
  wedgeBox,
  wedgeCentroid,
  wedgePath,
  type Box,
  type Point,
} from "../geometry.ts";
import { floorLayout, getArt, pileScale, placePieces, wedgeLayout } from "../placement.ts";
import { BOWL, type ManifestEntry, type PiecePlacement, type PlacementArea } from "../types.ts";

export type BowlSvgOpts = {
  /** Output width and height in pixels; the viewBox stays the C6 0 0 1000 1000. */
  size: number;
  /** "href" links photos by URL (Node with a resolver, or debugging); "data-uri" inlines them. */
  images: "href" | "data-uri";
  /** Data URIs keyed by `Img.src`, required in "data-uri" mode. */
  imageData?: Record<string, string>;
};

/** Ids inside the export SVG. One export copy exists at a time, so a fixed prefix is enough. */
const ID = "sbx";
const MAX_WEDGES = 6;

type Item = {
  layer: string;
  id: string;
  portion: Portion;
  art: ManifestEntry;
  d: string;
  box: Box;
  center: Point;
  placements: PiecePlacement[];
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

function formOf(id: string): Form {
  return ingredientById(id)?.form ?? "chunk";
}

function frames(art: ManifestEntry): number {
  return art.pieces?.frames.length ?? 0;
}

function place(pick: Pick, areaIndex: number, area: PlacementArea, art: ManifestEntry) {
  return placePieces({
    itemId: pick.id,
    areaIndex,
    area,
    form: formOf(pick.id),
    portion: pick.portion,
    frames: frames(art),
  });
}

/** The floor halves and wedges the bowl draws, in C6 order (the same as the live bowl's items). */
function items(bowl: Bowl): Item[] {
  const bases = bowl.base.slice(0, 2);
  const halves = bases.length ? floorLayout(bases.length === 1 ? 1 : 2) : [];
  const floors = bases.flatMap((pick, i): Item[] => {
    const half = halves[i]?.half;
    if (!half) return [];
    const art = getArt(pick.id);
    return [
      {
        layer: `floor-${String(i)}`,
        id: pick.id,
        portion: pick.portion,
        art,
        d: floorPath(half),
        box: FLOOR_BOX,
        center: floorCentroid(half),
        placements: place(pick, i, `floor-${half}`, art),
      },
    ];
  });
  const picks = [...bowl.protein, ...bowl.veg].slice(0, MAX_WEDGES);
  const layout = wedgeLayout(picks.length);
  const wedges = picks.flatMap((pick, i): Item[] => {
    const wedge = layout[i];
    if (!wedge) return [];
    const art = getArt(pick.id);
    return [
      {
        layer: `wedge-${String(i)}`,
        id: pick.id,
        portion: pick.portion,
        art,
        d: wedgePath(wedge),
        box: wedgeBox(wedge),
        center: wedgeCentroid(wedge),
        placements: place(pick, i, wedge, art),
      },
    ];
  });
  return [...floors, ...wedges];
}

function uniqueArt(list: Item[]): ManifestEntry[] {
  return [...new Map(list.map((i) => [i.art.id, i.art])).values()];
}

/** Every photo URL the bowl's SVG references, once each: what a caller inlines for "data-uri". */
export function bowlImageSrcs(bowl: Bowl): string[] {
  const list = items(bowl);
  const srcs = [
    getArt("linen").hero.src,
    getArt("bowl").hero.src,
    ...list.map((i) => pileImage(i.art).src),
    ...uniqueArt(list).flatMap((a) => (a.pieces ? [a.pieces.atlas.src] : [])),
  ];
  return [...new Set(srcs)];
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

function itemSvg(item: Item, href: (src: string) => string): string {
  const shadow = PILE_SHADOW[item.portion];
  const clip = `${ID}-clip-${item.layer}`;
  const pile = el(
    "g",
    { "data-part": "pile" },
    el(
      "g",
      { "data-part": "pile-scale", transform: scaleAround(item.center, pileScale(item.portion)) },
      el("path", {
        d: item.d,
        "fill-rule": "evenodd",
        fill: COLOR.ink,
        opacity: shadow.opacity,
        transform: `translate(${fmt(shadow.dx)} ${fmt(shadow.dy)})`,
        "data-part": "shadow",
      }) +
        el("image", {
          href: href(pileImage(item.art).src),
          x: item.box.x,
          y: item.box.y,
          width: item.box.w,
          height: item.box.h,
          preserveAspectRatio: "xMidYMid slice",
          "clip-path": `url(#${clip})`,
          "data-part": "pile-image",
        }),
    ),
  );
  const atlas = item.art.pieces?.frames ?? [];
  const pieces = item.placements
    .map((p) => {
      const frame = atlas[p.frame];
      if (!frame) return "";
      const size = pieceSize(frame, p.scale);
      return el("use", {
        href: `#${frameId(ID, item.art.id, p.frame)}`,
        x: -size.w / 2,
        y: -size.h / 2,
        width: size.w,
        height: size.h,
        transform: pieceTransform(p),
        "data-part": "piece",
      });
    })
    .join("");
  return el(
    "g",
    { "data-layer": item.layer, "data-item": item.id, "data-portion": item.portion },
    pile + pieces,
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

/** An atlas `<image>` and its frame symbols; `used` keeps only those frames. */
function atlasDefs(art: ManifestEntry, href: (src: string) => string, used?: Set<number>): string {
  const pieces = art.pieces;
  if (!pieces) return "";
  const atlasId = `${ID}-atlas-${art.id}`;
  const atlas = el("image", {
    id: atlasId,
    href: href(pieces.atlas.src),
    width: pieces.atlas.w,
    height: pieces.atlas.h,
  });
  const symbols = pieces.frames.map(([x, y, w, h], i) =>
    used && !used.has(i)
      ? ""
      : el(
          "symbol",
          { id: frameId(ID, art.id, i), viewBox: `${fmt(x)} ${fmt(y)} ${fmt(w)} ${fmt(h)}` },
          el("use", { href: `#${atlasId}` }),
        ),
  );
  return atlas + symbols.join("");
}

function clipDef(i: Item): string {
  return el(
    "clipPath",
    { id: `${ID}-clip-${i.layer}`, clipPathUnits: "userSpaceOnUse" },
    el("path", { d: i.d, "clip-rule": "evenodd" }),
  );
}

function defs(list: Item[], href: (src: string) => string): string {
  // Each atlas is one `<image>` that its frame symbols `<use>`, so a data URI appears once, not
  // once per frame.
  const symbols = uniqueArt(list)
    .map((art) => atlasDefs(art, href))
    .join("");
  return el("defs", {}, glossDef() + symbols + list.map(clipDef).join(""));
}

/** The defs one item's layer uses: its clip path and the atlas frames its pieces show. */
function itemDefs(item: Item, href: (src: string) => string): string {
  const frames = new Set(
    item.placements.filter((p) => item.art.pieces?.frames[p.frame]).map((p) => p.frame),
  );
  return el("defs", {}, (frames.size ? atlasDefs(item.art, href, frames) : "") + clipDef(item));
}

function surfaceSvg(href: (src: string) => string): string {
  return el(
    "g",
    { "data-layer": "surface" },
    el("image", {
      href: href(getArt("linen").hero.src),
      x: 0,
      y: 0,
      width: BOWL.size,
      height: BOWL.size,
      preserveAspectRatio: "xMidYMid slice",
    }),
  );
}

function bowlSvg(href: (src: string) => string): string {
  const { cx, cy, rim } = BOWL;
  const clip = `${ID}-rim`;
  return el(
    "g",
    { "data-layer": "bowl" },
    el(
      "defs",
      {},
      el(
        "clipPath",
        { id: clip, clipPathUnits: "userSpaceOnUse" },
        el("circle", { cx, cy, r: rim }),
      ),
    ) +
      el("circle", { cx: cx + 8, cy: cy + 14, r: rim, fill: COLOR.ink, opacity: 0.18 }) +
      el("image", {
        href: href(getArt("bowl").hero.src),
        x: cx - rim,
        y: cy - rim,
        width: 2 * rim,
        height: 2 * rim,
        preserveAspectRatio: "xMidYMid slice",
        "clip-path": `url(#${clip})`,
      }),
  );
}

function sauceSvg(s: DerivedBowl["sauces"][number], index: number, bothDollops: boolean): string {
  const edge = sauceEdge(s.color);
  const round = { "stroke-linecap": "round", "stroke-linejoin": "round" } as const;
  let body: string;
  if (s.style === "dollop") {
    const d = dollopPath(index, bothDollops);
    const c = dollopCenter(index, bothDollops);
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
        cx: c.x - 14,
        cy: c.y - 18,
        rx: DOLLOP_R * 0.6,
        ry: DOLLOP_R * 0.45,
        fill: `url(#${ID}-gloss)`,
        "data-part": "highlight",
      });
  } else {
    const d = drizzlePath(index);
    // The live bowl's tap target, kept (unpainted) because the replay tells a drizzle by it.
    body =
      el("path", { d, fill: "none", stroke: "none", "data-part": "hit" }) +
      el("path", {
        d,
        fill: "none",
        stroke: edge,
        "stroke-width": SAUCE_STROKE.edge,
        ...round,
        "data-part": "edge",
      }) +
      el("path", {
        d,
        fill: "none",
        stroke: s.color,
        "stroke-width": SAUCE_STROKE.color,
        ...round,
        "data-part": "color",
      }) +
      el("path", {
        d,
        fill: "none",
        stroke: COLOR.card,
        "stroke-opacity": 0.4,
        "stroke-width": SAUCE_STROKE.highlight,
        ...round,
        transform: `translate(${fmt(HIGHLIGHT_SHIFT.x)} ${fmt(HIGHLIGHT_SHIFT.y)})`,
        "data-part": "highlight",
      });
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
    list.map((i) => itemSvg(i, href)).join("") +
    sauces.map((s, i) => sauceSvg(s, i, bothDollops)).join("") +
    steamSvg();
  return svgRoot(
    opts,
    defs(list, href) + surfaceSvg(href) + el("g", { "data-part": "stage" }, stage),
  );
}

/**
 * The same end state split into its layers in stacking order, each a standalone SVG with only the
 * defs it uses (T35b). Drawn one after the other onto one canvas they give the same pixels as
 * `renderBowlSvg`, but each draw decodes and rasterizes only one layer's photos, so a card never
 * spends one long frame on the whole bowl.
 */
export function renderBowlSvgLayers(bowl: Bowl, derived: DerivedBowl, opts: BowlSvgOpts): string[] {
  const href = resolver(opts);
  const { sauces, bothDollops } = sauceList(derived);
  const staged = (layer: string, layerDefs = "") =>
    svgRoot(opts, layerDefs + el("g", { "data-part": "stage" }, layer));
  return [
    svgRoot(opts, surfaceSvg(href)),
    staged(bowlSvg(href)),
    ...items(bowl).map((i) => staged(itemSvg(i, href), itemDefs(i, href))),
    ...sauces.map((s, i) =>
      staged(sauceSvg(s, i, bothDollops), s.style === "dollop" ? el("defs", {}, glossDef()) : ""),
    ),
    staged(steamSvg()),
  ];
}
