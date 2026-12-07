// W16 published bowl at phone width (T51): the peanut tofu house bowl as a post with 38 ratings
// averaging 4.4, rated 4 by this browser. A fixture has no API field (C9), so this module primes
// the page's bowl cache, and the fixture never calls the API.
import { BAYES } from "../../contracts/constants.ts";
import type { Fixture } from "../../contracts/ui.ts";
// The cache module only, not the Spoons index: the visual harness loads fixtures in Node.
import { primeBowl } from "../../components/Spoons/cache.ts";
import type { BowlRes } from "../../components/Spoons/community.ts";
import { ARCHETYPES } from "../../data/index.ts";
import { encode } from "../../lib/codec.ts";
import { deriveBowl } from "../../lib/derive.ts";
import { roundMacros } from "../../lib/macros.ts";
import { initialState } from "../../state/reducer.ts";

export const W16_ID = "w16PeanutTf";

const bowl = ARCHETYPES.find((a) => a.slug === "peanut-tofu")?.bowl ?? initialState.bowl;
const derived = deriveBowl(bowl);
const sum = 167;
const count = 38;

export const W16_BOWL: BowlRes = {
  id: W16_ID,
  code: encode(bowl),
  name: derived.name,
  family: derived.family,
  diet: derived.diet,
  allergens: derived.allergens,
  macros: (({ kcal, protein, carbs, fat }) => ({ kcal, protein, carbs, fat }))(
    roundMacros(derived.macros),
  ),
  avg: sum / count,
  count,
  score: (BAYES.C * BAYES.m + sum) / (BAYES.C + count),
  mine: 4,
};

primeBowl(W16_BOWL);

export default {
  id: "w16",
  route: `/b/${W16_ID}`,
  state: initialState,
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: {
    visible: [
      "header",
      "page-published",
      "published-bowl",
      "published-name",
      "published-average",
      "spoons",
    ],
    order: ["published-bowl", "published-name", "published-average", "spoons"],
  },
  wireframe: "w16",
  spec: "Community (M2): Publish, Rate, Build this bowl; Sharing > Link previews",
  harness: "app",
} satisfies Fixture;
