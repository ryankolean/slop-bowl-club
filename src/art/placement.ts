// Contract C6 placement: the base's floor halves, the toppings' spots on the ring and the seeded
// jitter of each portion. Pure, so the live bowl, the replay and the export render (T35) draw
// identical bowls.
import type { Portion } from "../contracts/domain.ts";
import { mulberry32, seedFrom } from "../lib/rng.ts";
import { kitIds, manifest, placeholders } from "./manifest.ts";
import { CAMERA, MAX_SPOTS, RING, type FloorHalf, type ManifestEntry, type Spot } from "./types.ts";

/**
 * `count` spots (0 to 6) shared evenly around the tilted ring, clockwise. The first is `180 / count`
 * degrees from the back, so every layout is symmetrical and an odd count has one portion front and
 * center. Portions stand upright: a spot has no turn of its own.
 */
export function spotLayout(count: number): Spot[] {
  const n = Math.max(0, Math.min(MAX_SPOTS, Math.floor(count)));
  const r = RING.radius[n - 1] ?? 0;
  const size = RING.size[n - 1] ?? 0;
  return Array.from({ length: n }, (_, index) => {
    const theta = ((180 + index * 360) / n) * (Math.PI / 180);
    return {
      index,
      x: round2(RING.cx + r * Math.sin(theta)),
      y: round2(RING.cy - CAMERA.tilt * r * Math.cos(theta)),
      rot: 0,
      size,
    };
  });
}

/** The order to draw spots in, back to front: indices into `spots` by resting y, ties by `index`. */
export function drawOrder(spots: readonly Spot[]): number[] {
  return spots
    .map((s, i) => ({ i, y: s.y, index: s.index }))
    .sort((a, b) => a.y - b.y || a.index - b.index)
    .map((s) => s.i);
}

export function floorLayout(baseCount: 1 | 2): { half: FloorHalf }[] {
  return baseCount === 1 ? [{ half: "full" }] : [{ half: "left" }, { half: "right" }];
}

// Seeded jitter, so no two bowls look stamped: a small tilt and a slight size change only.
const JITTER = { rotDeg: CAMERA.jitterDeg, scale: 0.04 } as const;

/**
 * The portion in `spot`: the spot's position, with a rotation and scale jitter seeded by the item
 * and the spot, so it is stable while picking and identical in the live bowl, the replay and the
 * export.
 */
export function placePortion(a: { itemId: string; spot: Spot }): Spot {
  const rnd = mulberry32(seedFrom(a.itemId, String(a.spot.index)));
  const rot = a.spot.rot + (rnd() * 2 - 1) * JITTER.rotDeg;
  const size = a.spot.size * (1 + (rnd() * 2 - 1) * JITTER.scale);
  return { ...a.spot, rot: round2(rot), size: round2(size) };
}

// Two decimals keep the export SVG short; the error is far below a device pixel.
function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

const PILE_SCALE: Readonly<Record<Portion, number>> = { light: 0.7, regular: 1, extra: 1.15 };

/** Portion (Light, Regular, Extra) scales a topping's one portion; a base fills the bowl at every portion. */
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
