// The grams a card shows (spec: Cards and portions; Portions and grams): its own grams when picked,
// otherwise what it would get if added at Regular, with the step's other picks re-split.
import type { Bowl, Step } from "../../contracts/domain.ts";
import { pickGrams } from "../../lib/grams.ts";

export function cardGrams(bowl: Bowl, step: Step, id: string): number {
  const at = bowl[step].findIndex((p) => p.id === id);
  if (at >= 0) return pickGrams(bowl)[step][at] ?? 0;
  const added: Bowl = { ...bowl, [step]: [...bowl[step], { id, portion: "regular" }] };
  return pickGrams(added)[step].at(-1) ?? 0;
}
