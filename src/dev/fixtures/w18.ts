// W18 Edit from the bowl: chicken thigh's wedge is selected and its popover is open (name, grams,
// macros, Light / Regular / Extra, Swap, Remove). Broccoli at Light and chicken thigh at Extra sit
// beside a regular wedge, so the three portions read from the bowl alone. Rendered by the
// primitives gallery until T30 moves it into the builder.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w18",
  route: "/build",
  state: {
    ...initialState,
    step: "veg",
    bowl: {
      base: [{ id: "rice-jasmine", portion: "regular" }],
      protein: [{ id: "chicken-thigh", portion: "extra" }],
      veg: [
        { id: "broccoli", portion: "light" },
        { id: "corn", portion: "regular" },
      ],
      sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
    },
    seq: 4,
  },
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: { visible: ["bowl-stage", "popover-bowl", "bowl-popover-chicken-thigh"] },
  wireframe: "w18",
  spec: "Experience > Bowl composition (top-down); Animation choreography (portions)",
  harness: "primitives",
} satisfies Fixture;
