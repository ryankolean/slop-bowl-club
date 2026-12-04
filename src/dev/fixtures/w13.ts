// W13 archetype page at phone width (T41): Gochujang beef's recipe page, title and blurb, the flat
// bowl, Build this bowl, macros, diet and allergen tags, ingredient grams, the sauce recipe, the
// explainer and More bowls.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w13",
  route: "/bowls/gochujang-beef",
  state: initialState,
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: {
    visible: [
      "header",
      "page-archetype",
      "archetype-title",
      "archetype-bowl",
      "archetype-build",
      "archetype-macros",
    ],
    order: ["archetype-title", "archetype-bowl", "archetype-build", "archetype-macros"],
  },
  wireframe: "w13",
  spec: "Goals 18 (archetype pages); Diet and allergens (where tags appear)",
  harness: "app",
} satisfies Fixture;
