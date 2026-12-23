// The colors a sauce is painted with, all from its live mix (T73; study, "Tones"). Darkening alone
// turns pale and brown sauces grey, so dark tones lean toward the art line's warm brown. A thin sauce
// raises the mix to a power instead, the way a thinner layer of it would look.
import type { SauceLook } from "../lib/sauceLook.ts";
import { COLOR } from "../styles/tokens.ts";

type Rgb = readonly [number, number, number];

/** One flat tone: the outline it fills (sauceShapes.ts), how, and how far it is moved. */
export type SauceInk = {
  outline: "stain" | "line" | "lip" | "film" | "body" | "light" | "deep" | "glow" | "shine";
  fill: string;
  opacity: number;
  move?: { x: number; y: number };
  /** Set where it lies under or over the whole sauce, not on one piece of it. */
  on?: "under" | "over";
};

const parse = (hex: string): Rgb => {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};

const each = (c: Rgb, f: (v: number, i: 0 | 1 | 2) => number): Rgb => [
  f(c[0], 0),
  f(c[1], 1),
  f(c[2], 2),
];

const hex = (c: Rgb): string =>
  `#${c
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

const mix = (a: Rgb, b: Rgb, t: number): Rgb => each(a, (v, i) => v + (b[i] - v) * t);
const WHITE: Rgb = [255, 255, 255];
const BROWN = parse(COLOR.artLine);

/** Darker by `k`, then `t` of the way to the art line's brown. */
const shade = (c: Rgb, k: number, t: number) =>
  mix(
    each(c, (v) => v * k),
    BROWN,
    t,
  );

const saturate = (c: Rgb, k: number): Rgb => {
  const grey = (c[0] + c[1] + c[2]) / 3;
  return each(c, (v) => grey + (v - grey) * k);
};

const SHADOW = { outline: "lip", fill: COLOR.line, move: { x: 6, y: 9 }, on: "under" } as const;
const SHINE: SauceInk = { outline: "shine", fill: COLOR.card, opacity: 0.95, on: "over" };

function creamy(c: Rgb): SauceInk[] {
  return [
    { ...SHADOW, opacity: 0.34 },
    { outline: "line", fill: hex(shade(c, 0.42, 0.3)), opacity: 1 },
    { outline: "lip", fill: hex(shade(c, 0.82, 0.16)), opacity: 1 },
    { outline: "body", fill: hex(c), opacity: 1 },
    { outline: "light", fill: hex(mix(c, WHITE, 0.26)), opacity: 1 },
    SHINE,
  ];
}

function clear(c: Rgb): SauceInk[] {
  return [
    { ...SHADOW, opacity: 0.3 },
    { outline: "line", fill: hex(shade(c, 0.5, 0.35)), opacity: 1 },
    { outline: "lip", fill: hex(saturate(shade(c, 0.88, 0.2), 1.3)), opacity: 1 },
    { outline: "body", fill: hex(saturate(c, 1.25)), opacity: 1 },
    { outline: "deep", fill: hex(saturate(shade(c, 0.9, 0.16), 1.4)), opacity: 1 },
    { outline: "glow", fill: hex(saturate(mix(c, WHITE, 0.5), 1.5)), opacity: 1, on: "over" },
    SHINE,
  ];
}

function thin(c: Rgb): SauceInk[] {
  const film = (p: number) =>
    saturate(
      each(c, (v) => 255 * (v / 255) ** p),
      1.55,
    );
  return [
    { outline: "stain", fill: hex(film(0.3)), opacity: 0.38 },
    { outline: "line", fill: hex(film(0.85)), opacity: 0.78 },
    { outline: "film", fill: hex(film(0.42)), opacity: 0.72 },
    { outline: "body", fill: hex(film(0.6)), opacity: 0.72 },
    { outline: "deep", fill: hex(film(0.95)), opacity: 0.85 },
    { outline: "glow", fill: hex(mix(film(0.35), WHITE, 0.5)), opacity: 0.9 },
    SHINE,
  ];
}

/** Every tone the look needs, in painting order. `color` is `#rrggbb`. */
export function sauceInks(color: string, look: SauceLook): SauceInk[] {
  const c = parse(color);
  if (look === "wet") return thin(c);
  return look === "glaze" ? clear(c) : creamy(c);
}
