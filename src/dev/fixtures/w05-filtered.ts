// W05 Veggies step with filters on (Vegan, Free of soy): the step row's Filters button shows its
// count, and the allergen row warns about edamame (soy) and kimchi (not vegan) with one-tap removes.
// Until T30 lands the builder, it renders through the gallery: the FilterBar demo shows this step
// row on this path with this state and these filters.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w05-filtered",
  route: "/build",
  state: {
    ...initialState,
    step: "veg",
    bowl: {
      base: [{ id: "rice-brown", portion: "regular" }],
      protein: [{ id: "beans-black", portion: "regular" }],
      veg: [
        { id: "broccoli", portion: "regular" },
        { id: "edamame", portion: "regular" },
        { id: "kimchi", portion: "regular" },
        { id: "corn", portion: "regular" },
      ],
      sauces: [],
    },
  },
  filters: { diet: "vegan", freeOf: ["soy"] },
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: {
    visible: ["filterbar-open", "conflict-edamame", "conflict-kimchi"],
  },
  wireframe: "w05",
  spec: "Data model > Diet and allergens; Interaction details > Mobile layout (375)",
  harness: "primitives",
} satisfies Fixture;
