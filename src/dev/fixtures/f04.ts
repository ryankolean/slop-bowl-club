// F04 section 3, Portion as seen in the bowl: the same bowl (jasmine rice, chicken thigh) at Light,
// Regular and Extra, side by side. Light sets a smaller portion in its spot; Extra sets a larger one
// with a deeper shadow. The base fills the bowl at every portion. Rendered by the primitives gallery.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "f04",
  route: "/build",
  state: {
    ...initialState,
    step: "protein",
    bowl: {
      base: [{ id: "rice-jasmine", portion: "regular" }],
      protein: [{ id: "chicken-thigh", portion: "regular" }],
      veg: [],
      sauces: [],
    },
  },
  viewport: { w: 1280, h: 800 },
  flags: { art: "placeholder" },
  expect: {
    visible: ["bowl-portions", "bowl-portion-light", "bowl-portion-regular", "bowl-portion-extra"],
  },
  wireframe: "f04",
  spec: "Experience > Animation choreography (portions); Ingredient art",
  harness: "primitives",
} satisfies Fixture;
