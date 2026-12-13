// Contract C6 (docs/factory/contracts.md): art manifest, kit sidecars and bowl geometry.
import type { ArtEntry } from "../contracts/domain.ts";

// Shared art that is not an ingredient or a sauce component. `cup` and `bottle` are vector
// stubs until T44d.
export const SHARED_ART_IDS = ["bowl", "linen", "cup", "bottle"] as const;
export type SharedArtId = (typeof SHARED_ART_IDS)[number];

// Bowl coordinate system: SVG viewBox "0 0 1000 1000". The base fills the rim; toppings sit on a
// ring over it.
export const BOWL = {
  size: 1000,
  cx: 500,
  cy: 500,
  rim: 470,
  floor: 400,
} as const;

// The brand guide's ring (section 7, Plating), on its 200-unit bowl, whose bowl art spans 196
// units: `unit` maps one of those onto this viewBox. `size` is a portion's long edge and `radius`
// the ring radius, both by topping count 1 to 6. Each size is the largest that keeps an Extra
// portion at maximum jitter inside the floor (T59). The first spot is 60 degrees above three
// o'clock, which is 30 degrees clockwise from 12.
export const RING = {
  unit: BOWL.rim / 98,
  size: [76, 66, 59, 52, 49, 46],
  radius: [36, 42, 46, 50, 52, 54],
  firstDeg: 30,
} as const;
export const MAX_SPOTS = 6;

// One topping's spot: center in viewBox units, `rot` in degrees (the portion turns to follow the
// rim), `size` the portion's long edge in viewBox units at Regular.
export type Spot = { index: number; x: number; y: number; rot: number; size: number };
export type FloorHalf = "full" | "left" | "right";
export type ManifestEntry = ArtEntry & { placeholder: boolean };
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
