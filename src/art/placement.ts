// Contract C6 placement. Stub from T10; T24 implements it and deletes `__STUB__`.
// Safe fakes: no wedges, no pieces, so the bowl shows heroes only. getArt is a real lookup.
import type { Form, Portion } from "../contracts/domain.ts";
import { manifest } from "./manifest.ts";
import type { FloorHalf, ManifestEntry, PiecePlacement, PlacementArea, Wedge } from "./types.ts";

export const __STUB__ = true;

// Stubs are typed constants so the frozen signatures carry their parameter names.
export const wedgeLayout: (count: number) => Wedge[] = () => [];

export const floorLayout: (baseCount: 1 | 2) => { half: FloorHalf }[] = () => [];

export const pieceCount: (form: Form, portion: Portion) => number = () => 0;

export const placePieces: (a: {
  itemId: string;
  areaIndex: number;
  area: PlacementArea;
  form: Form;
  portion: Portion;
  frames: number;
}) => PiecePlacement[] = () => [];

export const pileScale: (portion: Portion) => number = () => 1;

// An unknown id gets the same vector stub as `cup` and `bottle`, so a missing kit never crashes.
const UNKNOWN_HERO = {
  src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 320'%3E%3Ccircle cx='160' cy='160' r='120' fill='%23d9cbb5'/%3E%3C/svg%3E",
  w: 320,
  h: 320,
};

export function getArt(id: string): ManifestEntry {
  return (
    manifest[id] ?? {
      id,
      hero: UNKNOWN_HERO,
      dominant: "#d9cbb5",
      credit: { kind: "generated", source: "src/art/placement.ts", license: "MIT" },
      placeholder: true,
    }
  );
}
