// What a placed sauce draws (T73): its pieces, inks and parts, for the live bowl and the export alike.
import type { SauceLook } from "../lib/sauceLook.ts";
import { fmt } from "./geometry.ts";
import { sauceInks, type SauceInk } from "./sauceInks.ts";
import type { At } from "./sauceCover.ts";
import type { Pour, SaucePlace } from "./saucePlacement.ts";
import { SAUCE_SHAPES } from "./sauceShapes.ts";

type Piece = { part: string; tones: Partial<Record<string, string>>; at?: At | undefined };

/** One flat shape. `edge` marks the ones that carry the editor's outline: together, the sauce's rim. */
export type SaucePaint = {
  d: string;
  fill: string;
  opacity: number;
  transform: string | null;
  edge?: boolean;
};
/** What moves together: `shade`, `body`, `drips`, `pool` or `highlight`. */
export type SaucePart = { part: string; paint: SaucePaint[] };

/** The pieces a placed sauce shows, in painting order. */
function piecesOf(look: SauceLook, p: SaucePlace): Piece[] {
  if (look === "zigzag") {
    const s = SAUCE_SHAPES.zigzag.pieces;
    return [s.body, s.shine];
  }
  if (look === "mound") {
    const s = SAUCE_SHAPES.mound.pieces;
    return [s.base, s.middle, s.top, s.shine];
  }
  if (look === "wet") {
    const s = SAUCE_SHAPES.wet.pieces;
    if (p.target === null) return [s.puddle, s.puddleShine];
    if (!p.pool) return [s.body, s.drips, s.shine];
    const at = p.side === "right" ? SAUCE_SHAPES.wet.toRight : undefined;
    return [{ ...s.left, at }, { ...s.leftShine, at }, s.poured, s.drips, s.shine];
  }
  const s = SAUCE_SHAPES.draped.pieces;
  if (p.target === null) return [s.puddle, s.puddleShine];
  const pool = p.side === "left" ? [s.left, s.leftShine] : [s.right, s.rightShine];
  return [s.body, s.drips, s.shine, ...(p.pool ? pool : [])];
}

const frame = (at: At): string => `translate(${fmt(at.x)} ${fmt(at.y)}) scale(${fmt(at.scale)})`;

/** Which pool a placed sauce drew, for the pour: beside its topping, or the sauce itself on the base. */
export function poolOf({
  target,
  pool,
  side,
}: SaucePlace): "left" | "right" | "puddle" | undefined {
  if (!pool) return undefined;
  return target === null ? "puddle" : side;
}

/** A placed sauce in its color: its parts in painting order, inside a group moved by `transform`. */
export function paintSauce(
  color: string,
  { look, place }: Pour,
): { transform: string; parts: SaucePart[] } {
  const inks = sauceInks(color, look);
  const pieces = piecesOf(look, place);
  const paint = (list: SauceInk[], tones: Piece["tones"], at?: At): SaucePaint[] =>
    list.flatMap(({ outline, fill, opacity, move }) => {
      const d = tones[outline];
      const own = move ? `translate(${fmt(move.x)} ${fmt(move.y)})` : null;
      const transform = at ? frame(at) + (own ?? "") : own;
      return d ? [{ d, fill, opacity, transform, edge: outline === "line" }] : [];
    });
  const drawPieces = (list: SauceInk[]): SaucePart[] =>
    pieces
      .map(({ part, tones, at }) => ({ part, paint: paint(list, tones, at) }))
      .filter((p) => p.paint.length > 0);
  // A mound's tiers shade each other, and a thin sauce is see-through: both paint piece by piece.
  if (look === "mound" || look === "wet")
    return { transform: frame(place), parts: drawPieces(inks) };
  // Any other look is one melted body, so all its pieces share one shadow under it and one set of
  // lights over it. That is what keeps two pools in a full bowl inside the node budget.
  const whole = (on: SauceInk["on"]): SaucePaint[] =>
    inks
      .filter((ink) => ink.on === on)
      .flatMap((ink) => {
        const d = pieces.map((p) => p.tones[ink.outline] ?? "").join("");
        return paint([ink], { [ink.outline]: d });
      });
  // Its pieces are windows, whose own lines would cross the sauce: the shadow has the rim alone.
  const parts = [
    { part: "shade", paint: whole("under").map((p) => ({ ...p, edge: true })) },
    ...drawPieces(inks.filter((ink) => ink.on === undefined)).map(({ part, paint }) => ({
      part,
      paint: paint.map((p) => ({ ...p, edge: false })),
    })),
    { part: "highlight", paint: whole("over") },
  ];
  return { transform: frame(place), parts };
}

/** The placed sauce as one plain shape, for a bowl too small or too early to paint. */
export function sauceSilhouette({ look, place }: Pour): { transform: string; d: string } {
  // The thin pool on the right has a frame of its own, so the plain shape goes without it.
  const d = piecesOf(look, place).flatMap(({ tones, at }) => (at ? [] : (tones["line"] ?? [])));
  return { transform: frame(place), d: d.join("") };
}
