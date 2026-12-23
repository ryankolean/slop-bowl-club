// The deep bowl at every topping count (T62): 1 to 6 toppings, over one base and over two, with both
// sauce styles. The state holds the fullest bowl; the primitives gallery draws one bowl per count from
// it.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "b01",
  route: "/build",
  state: {
    ...initialState,
    step: "veg",
    bowl: {
      base: [
        { id: "rice-jasmine", portion: "regular" },
        { id: "quinoa", portion: "regular" },
      ],
      protein: [
        { id: "beef-ground", portion: "regular" },
        { id: "eggs", portion: "regular" },
      ],
      veg: [
        { id: "kimchi", portion: "regular" },
        { id: "carrot", portion: "regular" },
        { id: "cucumber", portion: "regular" },
        { id: "broccoli", portion: "regular" },
      ],
      sauces: [["s-kewpie", "s-sriracha", "s-lime"], ["s-yogurt"]],
    },
  },
  viewport: { w: 1280, h: 900 },
  flags: { art: "placeholder" },
  expect: {
    visible: ["bowl-counts", ...[1, 2, 3, 4, 5, 6].map((n) => `bowl-count-${String(n)}`)],
  },
  spec: "Drawn look and deep bowl > The bowl",
  harness: "primitives",
} satisfies Fixture;
