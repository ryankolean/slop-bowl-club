// Types for text.mjs.
import type { ResvgRenderOptions } from "@resvg/resvg-js";
export type Font = { size: number; weight: number; family: "display" | "body" };
export const FONT_OPTIONS: NonNullable<ResvgRenderOptions["font"]>;
export function fontAttrs(font: Font): string;
export function xml(v: string): string;
export function words(text: string): string[];
export function measureText(text: string, font: Font): number;
export function fit(text: string, font: Font, width: number, more?: boolean): string;
export function wrap(
  units: string[],
  sep: string,
  font: Font,
  width: number,
  max: number,
): string[];
