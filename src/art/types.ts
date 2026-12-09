// Contract C6 (docs/factory/contracts.md): art manifest, kit sidecars and bowl geometry.
import type { ArtEntry, Img } from "../contracts/domain.ts";

// Shared art that is not an ingredient or a sauce component. `cup` and `bottle` are vector
// stubs until T44d.
export const SHARED_ART_IDS = ["bowl", "linen", "cup", "bottle"] as const;
export type SharedArtId = (typeof SHARED_ART_IDS)[number];

// Bowl coordinate system: SVG viewBox "0 0 1000 1000". Wedges sit between r0 and r1.
export const BOWL = {
  size: 1000,
  cx: 500,
  cy: 500,
  rim: 470,
  floor: 400,
  r0: 150,
  r1: 400,
} as const;

// A piece's `scale` multiplies this many viewBox units on the frame's long edge.
export const PIECE_BASE = 90;

// Angles in radians, 0 at 12 o'clock, increasing clockwise.
export type Wedge = { index: number; start: number; end: number; r0: number; r1: number };
export type FloorHalf = "full" | "left" | "right";
export type PlacementArea = Wedge | "floor-full" | "floor-left" | "floor-right";
// Piece center in viewBox units; `rot` in degrees.
export type PiecePlacement = { frame: number; x: number; y: number; rot: number; scale: number };

// The bowl renderer (layers.tsx, export/svg.ts, components/Bowl, Hero) still draws the
// pre-brand-guide shape: a `pile` image per wedge and an optional `pieces` atlas. Until T56
// rebuilds plating, build-manifest.mjs bridges a kit's `portion` into `pile` and never sets
// `pieces`; T56 deletes `LegacyPlating` with the code that reads it.
export type LegacyPlating = {
  pile?: Img;
  pieces?: { atlas: Img; frames: [number, number, number, number][] };
};
export type ManifestEntry = ArtEntry & LegacyPlating & { placeholder: boolean };
export type Manifest = Readonly<Record<string, ManifestEntry>>;

// `src/art/kits/<id>/kit.json`: ArtEntry without `src` paths (the build fills them from the
// files next to the sidecar), plus `placeholder` and, for generated art, the `generation` record
// that makes a rerun reproducible. kit.schema.json is the source of truth.
export type KitImg = { w: number; h: number };
export type KitGeneration = {
  model: string; // e.g. "mflux-community/flux-1-schnell-mflux-q4"
  baseModel: string; // e.g. "black-forest-labs/FLUX.1-schnell"
  quantize: number; // bits
  steps: number;
  width: number;
  height: number;
  seed: number;
  prompt: string; // the full prompt, FRAMING then STYLE
  date: string; // generation date, YYYY-MM-DD
  source: string; // the original, relative to the run folder: "<id>/seed-<n>.png"
  pipeline: KitPipeline;
};
// Per-item processing choices, recorded so a rerun gives the same files.
export type KitPipeline = {
  kind: KitKind;
  crop?: [number, number, number, number]; // [left, top, right, bottom] in original pixels
  round?: boolean; // clip to the fitted rim circle (the sauce cup)
  normalize?: string; // linen only: target mean color
  contrast?: number; // linen only: weave contrast around the target
};
export type KitKind = "portion" | "base" | "ramekin" | "bowl" | "linen" | "gear";
export type KitSidecar = Omit<ArtEntry, "hero" | "portion" | "base"> & {
  hero: KitImg;
  portion?: KitImg;
  base?: KitImg;
  generation?: KitGeneration;
  placeholder: boolean;
};

// One line of the generated credits.json, rendered on /about and in dist/credits.txt.
export type CreditLine = ArtEntry["credit"] & {
  id: string;
  title?: string;
  license_url?: string;
  placeholder: boolean;
};
