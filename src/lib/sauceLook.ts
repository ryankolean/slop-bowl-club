// How a sauce is drawn, from what is in it (T73). The level is the average of the components that
// vote, by weight; the look adds how it is served.
import type { Sauce } from "../contracts/domain.ts";
import { SAUCE_COMPONENTS } from "../data/index.ts";
import { SAUCE_LEVEL } from "../data/sauceLevels.ts";
import { sauceStyle } from "./colormix.ts";

export type SauceLook = "zigzag" | "mound" | "blanket" | "glaze" | "wet";

const HONEY = ["s-honey-base", "s-honey"];

type Vote = { id: string; level: 1 | 2 | 3; weight: number };

/** The voting components, each once. Weights are whole tenths of a gram, so an exact half stays exact. */
function votes(sauce: Sauce): Vote[] {
  return SAUCE_COMPONENTS.flatMap(({ id, grams }) => {
    const level = sauce.includes(id) ? SAUCE_LEVEL[id] : null;
    return level ? [{ id, level, weight: Math.round(grams * 10) }] : [];
  });
}

const sum = (list: Vote[], of: (v: Vote) => number) => list.reduce((s, v) => s + of(v), 0);

/** 1 thin, 2 medium, 3 thick; halves go up. */
export function sauceLevel(sauce: Sauce): 1 | 2 | 3 {
  const list = votes(sauce);
  const weight = sum(list, (v) => v.weight);
  if (weight === 0) return 2;
  const twice = 2 * sum(list, (v) => v.weight * v.level);
  if (twice >= 5 * weight) return 3;
  return twice >= 3 * weight ? 2 : 1;
}

export function sauceLook(sauce: Sauce): SauceLook {
  const level = sauceLevel(sauce);
  if (level === 1) return "wet";
  if (level === 3) return sauceStyle(sauce) === "dollop" ? "mound" : "zigzag";
  const list = votes(sauce);
  const honey = list.filter((v) => HONEY.includes(v.id));
  return 2 * sum(honey, (v) => v.weight) > sum(list, (v) => v.weight) ? "glaze" : "blanket";
}
