// W05 Veggies at the limit: the grid's first four veggies picked, so the tab reads 4/4 and every
// card stays tappable (a fifth pick is refused with a shake and a toast, never a disabled card).
// The refusal itself is motion plus a 2 s toast, which a still fixture cannot hold.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w05",
  route: "/build",
  state: {
    ...initialState,
    step: "veg",
    bowl: {
      base: [{ id: "rice-jasmine", portion: "regular" }],
      protein: [{ id: "chicken-thigh", portion: "regular" }],
      veg: [
        { id: "cucumber", portion: "regular" },
        { id: "avocado", portion: "regular" },
        { id: "snap-peas", portion: "regular" },
        { id: "fajita-veg", portion: "regular" },
      ],
      sauces: [],
    },
    seq: 6,
  },
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: {
    visible: ["tab-veg", "tab-veg-count", "card-cucumber-check", "card-avocado-check"],
    order: ["header", "bowl", "meter", "tabs", "steprow", "grid", "actionbar"],
  },
  wireframe: "w05",
  spec: "Experience > Steps and selection rules; Interaction details > Mobile layout (375)",
  harness: "app",
} satisfies Fixture;
