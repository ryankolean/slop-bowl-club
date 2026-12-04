// D04 Desktop Veggies step at 1280: cucumber picked with its portion control, beside the bowl pane.
// Hover cross-highlight and the shortcut list need a pointer or a key press, so the T30b e2e
// specs (first-visit, shortcuts) cover them rather than this still.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "d04",
  route: "/build",
  state: {
    ...initialState,
    step: "veg",
    bowl: {
      base: [{ id: "rice-jasmine", portion: "regular" }],
      protein: [{ id: "chicken-thigh", portion: "regular" }],
      veg: [{ id: "cucumber", portion: "regular" }],
      sauces: [],
    },
    seq: 3,
  },
  viewport: { w: 1280, h: 800 },
  flags: { art: "placeholder" },
  expect: {
    visible: ["bowl", "meter", "tab-veg", "card-cucumber-check", "card-avocado", "card-snap-peas"],
  },
  wireframe: "d04",
  spec: "Interaction details > Desktop and keyboard",
  harness: "app",
} satisfies Fixture;
