// Contract C6 (docs/factory/contracts.md): art manifest, kit sidecars and bowl geometry.
import type { ArtEntry } from "../contracts/domain.ts";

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

export type ManifestEntry = ArtEntry & { placeholder: boolean };
export type Manifest = Readonly<Record<string, ManifestEntry>>;

// `src/art/kits/<id>/kit.json`: ArtEntry without `src` paths (the build fills them from the
// files next to the sidecar), plus `placeholder`. kit.schema.json is the source of truth.
export type KitImg = { w: number; h: number };
export type KitSidecar = Omit<ArtEntry, "hero" | "pile" | "pieces"> & {
  hero: KitImg;
  pile?: KitImg;
  pieces?: { atlas: KitImg; frames: [number, number, number, number][] };
  placeholder: boolean;
};

// One line of the generated credits.json, rendered on /about and in dist/credits.txt.
export type CreditLine = ArtEntry["credit"] & {
  id: string;
  title?: string;
  license_url?: string;
  placeholder: boolean;
};
