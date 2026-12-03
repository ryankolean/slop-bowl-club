// W04 Filters sheet: open on the Protein step with Vegetarian, Peanut and Sesame on. The bowl has
// chicken thigh (a diet conflict) and a tahini sauce (sesame), so both warnings show. Until T30 lands
// the builder, it renders through the gallery: the FiltersSheet demo opens itself on this path with
// this state and these filters.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w04",
  route: "/build",
  state: {
    ...initialState,
    step: "protein",
    bowl: {
      base: [{ id: "rice-jasmine", portion: "regular" }],
      protein: [{ id: "chicken-thigh", portion: "regular" }],
      veg: [{ id: "broccoli", portion: "regular" }],
      sauces: [["s-tahini", "s-sriracha"]],
    },
  },
  filters: { diet: "vegetarian", freeOf: ["peanut", "sesame"] },
  overlay: "filters",
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: {
    visible: [
      "sheet-filters",
      "filters-conflict-chicken-thigh",
      "filters-conflict-s-tahini",
      "filters-show",
    ],
  },
  wireframe: "w04",
  spec: "Data model > Diet and allergens; Interaction details > Mobile layout (375)",
  harness: "primitives",
} satisfies Fixture;
