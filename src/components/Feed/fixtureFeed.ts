// Sample feed for the w15 fixtures (dev and fixtures builds only; see onFeedFixture in api.ts).
// Real bowls run through the real codec and derivation, as the Worker does, so names, macros, diet
// and allergens match what the API would send. Ratings are made up and fixed.
import type { FeedItem, FeedQuery, FeedRes } from "../../contracts/api.ts";
import type { Bowl, Pick, ProteinFamily } from "../../contracts/domain.ts";
import { ARCHETYPES } from "../../data/archetypes.ts";
import { presetComponents } from "../../data/presets.ts";
import { encode } from "../../lib/codec.ts";
import { deriveBowl } from "../../lib/derive.ts";

const regular = (...ids: string[]): Pick[] => ids.map((id) => ({ id, portion: "regular" }));

const SOY: Bowl[] = [
  {
    base: regular("rice-brown"),
    protein: regular("tofu"),
    veg: regular("cucumber", "carrot", "edamame"),
    sauces: [presetComponents("peanut-sauce")],
  },
  {
    base: regular("quinoa"),
    protein: regular("tempeh"),
    veg: regular("snap-peas", "cabbage-red"),
    sauces: [presetComponents("sesame-ginger")],
  },
  {
    base: regular("rice-jasmine", "sweet-potato"),
    protein: regular("seitan"),
    veg: regular("corn", "romaine", "tomato-cherry"),
    sauces: [presetComponents("chipotle-crema")],
  },
];

// [average, votes, weekly score] per bowl, in list order.
const RATINGS: readonly [number, number, number][] = [
  [4.4, 38, 4.31],
  [4.2, 21, 4.04],
  [4.0, 12, 3.88],
  [4.6, 52, 4.52],
  [3.9, 17, 3.83],
  [4.1, 9, 3.86],
  [0, 0, 3.5],
];

function item(bowl: Bowl, i: number): FeedItem {
  const d = deriveBowl(bowl);
  const [avg, count, score] = RATINGS[i % RATINGS.length] ?? [0, 0, 3.5];
  return {
    id: `fixture${String(i + 1).padStart(2, "0")}`,
    code: encode(bowl),
    name: d.name,
    family: d.family,
    diet: d.diet,
    allergens: d.allergens,
    macros: {
      kcal: Math.round(d.macros.kcal),
      protein: Math.round(d.macros.protein),
      carbs: Math.round(d.macros.carbs),
      fat: Math.round(d.macros.fat),
    },
    avg,
    count,
    score,
  };
}

// Index order doubles as "newest first".
const ITEMS: readonly FeedItem[] = [...SOY, ...ARCHETYPES.slice(0, 4).map((a) => a.bowl)].map(item);

export function fixtureFeed(q: FeedQuery): FeedRes {
  const items = ITEMS.filter(
    (it) =>
      (!q.family || it.family === q.family) &&
      (q.diet !== "vegan" || it.diet === "vegan") &&
      (q.diet !== "vegetarian" || it.diet !== "omni") &&
      !it.allergens.some((a) => q.freeOf?.includes(a)),
  );
  if (q.sort === "top") items.sort((a, b) => b.score - a.score);
  if (q.sort === "protein") items.sort((a, b) => b.macros.protein - a.macros.protein);
  return { items, cursor: null };
}

export function fixtureBoard(family: ProteinFamily): FeedRes {
  return fixtureFeed({ sort: "top", window: "week", family });
}
