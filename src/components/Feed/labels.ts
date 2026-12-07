// Feed copy that more than one part of the page reads.
import type { FeedQuery } from "../../contracts/api.ts";
import type { Diet, ProteinFamily } from "../../contracts/domain.ts";

export const SORTS: readonly { sort: FeedQuery["sort"]; label: string }[] = [
  { sort: "top", label: "Top" },
  { sort: "new", label: "New" },
  { sort: "protein", label: "Most protein" },
];

export const WINDOWS: readonly { window: FeedQuery["window"]; label: string }[] = [
  { window: "week", label: "This week" },
  { window: "all", label: "All time" },
];

/** Chip order follows W15: the families people pick most come first. */
export const FAMILIES: readonly { family: ProteinFamily; label: string }[] = [
  { family: "poultry", label: "Poultry" },
  { family: "soy-seitan", label: "Soy & Seitan" },
  { family: "beef", label: "Beef" },
  { family: "seafood", label: "Seafood" },
  { family: "beans-legumes", label: "Beans" },
  { family: "pork", label: "Pork" },
  { family: "eggs-dairy", label: "Eggs & dairy" },
];

export function familyLabel(family: ProteinFamily): string {
  return FAMILIES.find((f) => f.family === family)?.label ?? family;
}

export const DIET_LABEL: Readonly<Record<Diet, string>> = {
  vegan: "Vegan",
  vegetarian: "Vegetarian",
  omni: "Omnivore",
};

/** "Top Soy & Seitan bowls this week" (spec, Leaderboards). */
export function boardTitle(family: ProteinFamily, window: FeedQuery["window"]): string {
  return `Top ${familyLabel(family)} bowls ${window === "week" ? "this week" : "of all time"}`;
}
