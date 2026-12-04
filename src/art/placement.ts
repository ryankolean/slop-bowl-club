// Contract C6 placement: wedge and floor geometry, piece counts and seeded piece placement. Pure,
// so the live bowl, the replay and the export render (T35) draw identical bowls.
import { PORTION_MULT } from "../contracts/constants.ts";
import type { Form, Portion } from "../contracts/domain.ts";
import { mulberry32, seedFrom } from "../lib/rng.ts";
import { kitIds, manifest, placeholders } from "./manifest.ts";
import {
  BOWL,
  PIECE_BASE,
  type FloorHalf,
  type ManifestEntry,
  type PiecePlacement,
  type PlacementArea,
  type Wedge,
} from "./types.ts";

const TAU = 2 * Math.PI;
const MAX_WEDGES = 6;

/** `count` equal wedges (0 to 6), clockwise from 12 o'clock, between radius r0 and r1. */
export function wedgeLayout(count: number): Wedge[] {
  const n = Math.max(0, Math.min(MAX_WEDGES, Math.floor(count)));
  return Array.from({ length: n }, (_, index) => ({
    index,
    start: (index * TAU) / n,
    end: ((index + 1) * TAU) / n,
    r0: BOWL.r0,
    r1: BOWL.r1,
  }));
}

export function floorLayout(baseCount: 1 | 2): { half: FloorHalf }[] {
  return baseCount === 1 ? [{ half: "full" }] : [{ half: "left" }, { half: "right" }];
}

const REGULAR_PIECES: Readonly<Record<Form, number>> = {
  grain: 5,
  chunk: 8,
  slice: 6,
  shred: 8,
  round: 6,
  floret: 6,
};

export function pieceCount(form: Form, portion: Portion): number {
  const n = Math.round(REGULAR_PIECES[form] * PORTION_MULT[portion]);
  return Math.min(10, Math.max(3, n));
}

// A piece's long edge as a share of PIECE_BASE, before jitter: round items are small, slices and
// strands long.
const FORM_SCALE: Readonly<Record<Form, number>> = {
  grain: 0.8,
  chunk: 0.9,
  slice: 1,
  shred: 1,
  round: 0.6,
  floret: 1,
};

// Seeded scale jitter, so no two drops look stamped (spec, Animation choreography).
const JITTER = 0.15;
// Grain clusters on the floor stay near the middle, where the wedges leave the floor visible.
const FLOOR_R = { min: 20, max: 300 } as const;

type Polar = { theta: number; r: number };

function toXY({ theta, r }: Polar): { x: number; y: number } {
  return { x: BOWL.cx + r * Math.sin(theta), y: BOWL.cy - r * Math.cos(theta) };
}

// Stratified along the angle so the pieces spread over the wedge instead of clumping, with a
// margin of half a piece so each piece's center keeps its body inside the area.
function inWedge(w: Wedge, i: number, n: number, half: number, rnd: () => number): Polar {
  const rMin = w.r0 + half;
  const rMax = w.r1 - half;
  const r = rMin + rnd() * (rMax - rMin);
  const span = w.end - w.start;
  const pad = Math.min(span * 0.2, half / r);
  const theta = w.start + pad + ((i + 0.2 + 0.6 * rnd()) / n) * (span - 2 * pad);
  return { theta, r };
}

function inFloor(half: FloorHalf, i: number, n: number, rnd: () => number): Polar {
  // Halves: "right" is clockwise 0 to pi (x >= 500), "left" pi to 2 pi (x <= 500).
  const start = half === "left" ? Math.PI : 0;
  const span = half === "full" ? TAU : Math.PI;
  const pad = half === "full" ? 0 : 0.15;
  const theta = start + pad + ((i + rnd()) / n) * (span - 2 * pad);
  // sqrt keeps the spread even over the area instead of crowding the middle.
  const r = FLOOR_R.min + Math.sqrt(rnd()) * (FLOOR_R.max - FLOOR_R.min);
  return { theta, r };
}

function floorHalf(area: Exclude<PlacementArea, Wedge>): FloorHalf {
  return area === "floor-full" ? "full" : area === "floor-left" ? "left" : "right";
}

/**
 * Seeded by the item and its area, so a pile is stable while picking and identical in the live
 * bowl, the replay and the export. `frames` is the atlas's frame count; with no atlas (0) there is
 * nothing to place.
 */
export function placePieces(a: {
  itemId: string;
  areaIndex: number;
  area: PlacementArea;
  form: Form;
  portion: Portion;
  frames: number;
}): PiecePlacement[] {
  if (a.frames <= 0) return [];
  const rnd = mulberry32(seedFrom(a.itemId, String(a.areaIndex)));
  const n = pieceCount(a.form, a.portion);
  const firstFrame = Math.floor(rnd() * a.frames);
  return Array.from({ length: n }, (_, i) => {
    const scale = FORM_SCALE[a.form] * (1 - JITTER + rnd() * 2 * JITTER);
    const half = (PIECE_BASE * scale) / 2;
    const polar =
      typeof a.area === "string"
        ? inFloor(floorHalf(a.area), i, n, rnd)
        : inWedge(a.area, i, n, half, rnd);
    const { x, y } = toXY(polar);
    return {
      frame: (firstFrame + i) % a.frames,
      x: round2(x),
      y: round2(y),
      rot: Math.round(rnd() * 360),
      scale: round2(scale),
    };
  });
}

// Two decimals keep the export SVG short; the error is far below a device pixel.
function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

const PILE_SCALE: Readonly<Record<Portion, number>> = { light: 0.7, regular: 1, extra: 1.15 };

export function pileScale(portion: Portion): number {
  return PILE_SCALE[portion];
}

// An unknown id gets the same vector stub as `cup` and `bottle`, so a missing kit never crashes.
const UNKNOWN_HERO = {
  src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 320'%3E%3Ccircle cx='160' cy='160' r='120' fill='%23d9cbb5'/%3E%3C/svg%3E",
  w: 320,
  h: 320,
};

// Which art the app draws. Screen and export baselines force "placeholder" through the fixture
// route (C9 `flags.art`), so a kit landing never changes them; kit fixtures and production use
// "kits". Only the dev fixture route ever changes it.
export type ArtMode = "placeholder" | "kits";
let artMode: ArtMode = "kits";

export function setArtMode(mode: ArtMode): void {
  artMode = mode;
}

export function getArtMode(): ArtMode {
  return artMode;
}

/** The entry for `id` in the current art mode, or undefined for an unknown id. */
export function findArt(id: string): ManifestEntry | undefined {
  // A kit for a new id had no entry before it landed, so placeholder mode has none either.
  if (artMode === "placeholder" && kitIds.has(id)) return placeholders[id];
  return manifest[id];
}

export function getArt(id: string): ManifestEntry {
  return (
    findArt(id) ?? {
      id,
      hero: UNKNOWN_HERO,
      dominant: "#d9cbb5",
      credit: { kind: "generated", source: "src/art/placement.ts", license: "MIT" },
      placeholder: true,
    }
  );
}
