// Contract C6 (docs/factory/contracts.md): art manifest, kit sidecars and bowl geometry.
import type { ArtEntry } from "../contracts/domain.ts";

// Shared art that is not an ingredient or a sauce component. `cup` and `bottle` are vector
// stubs until T44d.
export const SHARED_ART_IDS = ["bowl", "cup", "bottle"] as const;
export type SharedArtId = (typeof SHARED_ART_IDS)[number];

// The one fixed camera, looking down at about 33 degrees: a circle on the food is an ellipse `tilt`
// as tall as it is wide. There is no perspective, so a portion is the same size front and back.
// `maxAspect` caps how tall a standing portion may be against its width.
export const CAMERA = { tilt: 0.54, jitterDeg: 2, maxAspect: 0.95 } as const;

// Bowl coordinate system: SVG viewBox "0 0 1000 1000". `rim` is the inner rim's ellipse, `image` the
// bowl art's left edge, width and the line its foot stands on, `shadow` the ellipse on the table.
export const BOWL = {
  size: 1000,
  cx: 500,
  rim: { cy: 420, rx: 400, ry: 215 },
  image: { x: 75, w: 850, foot: 900 },
  shadow: { cx: 525, cy: 868, rx: 293, ry: 52 },
} as const;

// The ring the toppings rest on, by topping count 1 to 6: `size` is a portion's width at Regular and
// `radius` the ring's horizontal radius (vertically it is `CAMERA.tilt` of that). It sits lower than
// the rim's center because a spot is the point where a portion rests, not its middle.
export const RING = {
  cx: 500,
  cy: 470,
  size: [400, 396, 360, 330, 295, 280],
  radius: [0, 164, 190, 203, 213, 230],
} as const;
export const MAX_SPOTS = 6;

// One unit of the brand guide's 200-unit demo bowl in this viewBox: motion distances and the sauce
// stand-in are given in it.
export const MOTION_UNIT = 470 / 98;

// One topping's spot: `x`, `y` is the point where the portion rests in viewBox units, `rot` a small
// tilt in degrees and `size` the portion's width in viewBox units at Regular.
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
  tilt?: number; // portions: vertical scale, 1 for art painted at the drawn look's camera
  area?: [number, number, number, number]; // the ellipse a food surface fills in the original
  rim?: [number, number, number, number]; // the bowl: the ellipse where inner wall meets lip
  drop?: string[]; // colors of painted shadow the ground's flood fill may cross too
  open?: [number, number][]; // a place in each gap the food closes in, in original pixels
  gaps?: { at: [number, number]; drop: string }[]; // more of them, each crossing a color of its own
  vessel?: { id: "bowl" | "ramekin"; seed: number }; // what the hero is served in (vessels.json)
  empty?: boolean; // the bowl: painted full, cleared to bare glaze
};
export type KitKind = "portion" | "base" | "ramekin" | "bowl" | "gear";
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
