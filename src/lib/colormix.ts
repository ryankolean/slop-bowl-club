// Contract C4 (docs/factory/contracts.md). Spec: Sauce station.
import type { Sauce, SauceComponent } from "../contracts/domain.ts";
import { SAUCE_COMPONENTS } from "../data/index.ts";

const position = new Map(SAUCE_COMPONENTS.map((c, i) => [c.id, i]));

// Known components in catalog order, duplicates removed, so results ignore component order.
function parts(sauce: Sauce): SauceComponent[] {
  return [...new Set(sauce)]
    .filter((id) => position.has(id))
    .sort((a, b) => (position.get(a) ?? 0) - (position.get(b) ?? 0))
    .map((id) => SAUCE_COMPONENTS[position.get(id) ?? 0] as SauceComponent);
}

// IEC 61966-2-1 sRGB transfer functions. Mixing in linear light keeps a pale base from going
// muddy the way a plain average of sRGB bytes does.
function toLinear(byte: number): number {
  const v = byte / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function toByte(linear: number): number {
  const v = linear <= 0.0031308 ? linear * 12.92 : 1.055 * linear ** (1 / 2.4) - 0.055;
  return Math.min(255, Math.max(0, Math.round(v * 255)));
}

export function mixColor(sauce: Sauce): string {
  const sum = [0, 0, 0];
  let weight = 0;
  for (const c of parts(sauce)) {
    for (let ch = 0; ch < 3; ch++) {
      sum[ch] =
        (sum[ch] ?? 0) +
        c.colorWeight * toLinear(parseInt(c.color.slice(1 + ch * 2, 3 + ch * 2), 16));
    }
    weight += c.colorWeight;
  }
  if (weight === 0) return "#000000";
  return `#${sum
    .map((s) =>
      toByte(s / weight)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

export function sauceStyle(sauce: Sauce): "drizzle" | "dollop" {
  return parts(sauce).find((c) => c.slot === "base")?.style ?? "drizzle";
}
