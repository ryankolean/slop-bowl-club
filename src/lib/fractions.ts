// Contract C4 (docs/factory/contracts.md), spec: Portions and grams (sauce recipes).
import { CATEGORY_GRAMS } from "../contracts/constants.ts";
import type { Sauce, SauceComponent, Unit } from "../contracts/domain.ts";
import { componentById } from "../data/index.ts";

export type RecipeLine = {
  id: string;
  name: string;
  amount: number;
  unit: Unit;
  display: string;
  grams: number;
};

const STEP: Readonly<Record<Unit, number>> = {
  tsp: 0.25,
  tbsp: 0.5,
  cup: 0.25,
  clove: 0.5,
  piece: 0.5,
};
const PLURAL: Partial<Record<Unit, string>> = { clove: "cloves", piece: "pieces" };
const QUARTERS = ["", "1/4", "1/2", "3/4"] as const;

// Kitchen steps: tsp 1/4, tbsp 1/2, cup 1/4, clove 1/2, piece 1/2; never below one step.
// The 1e-9 nudge keeps a scaled amount that lands a hair under a half step (float noise) rounding
// up, as an exact half step would.
export function roundAmount(amount: number, unit: Unit): number {
  const step = STEP[unit];
  return Math.max(1, Math.round(amount / step + 1e-9)) * step;
}

// 1.5, "tbsp" -> "1 1/2 tbsp". Shown to the nearest quarter, the finest kitchen step.
export function formatAmount(amount: number, unit: Unit): string {
  const quarters = Math.round(amount * 4);
  const whole = Math.floor(quarters / 4);
  const number = [whole > 0 ? String(whole) : "", QUARTERS[quarters % 4] ?? ""]
    .filter(Boolean)
    .join(" ");
  const label = quarters > 4 ? (PLURAL[unit] ?? unit) : unit;
  return `${number || "0"} ${label}`;
}

function sauceParts(sauce: Sauce): SauceComponent[] {
  return sauce.map((id) => {
    const c = componentById(id);
    if (!c) throw new Error(`unknown sauce component ${id}`);
    return c;
  });
}

// Factor that brings a sauce's default amounts to 40 g. An empty sauce has nothing to scale.
function sauceScale(parts: SauceComponent[]): number {
  const total = parts.reduce((g, c) => g + c.grams, 0);
  return total > 0 ? CATEGORY_GRAMS.sauce / total : 0;
}

// Components scaled together so their grams total 40 per serving, then x servings (default 1).
// Servings multiply before rounding, so 2 servings is not just the 1-serving display doubled.
// grams stays unrounded; the UI rounds it for display.
export function sauceRecipe(sauce: Sauce, servings = 1): RecipeLine[] {
  const parts = sauceParts(sauce);
  const scale = sauceScale(parts) * servings;
  return parts.map((c) => {
    const amount = roundAmount(c.amount * scale, c.unit);
    return {
      id: c.id,
      name: c.name,
      amount,
      unit: c.unit,
      display: formatAmount(amount, c.unit),
      grams: c.grams * scale,
    };
  });
}
