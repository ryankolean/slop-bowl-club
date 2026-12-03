// F03 Phone sizes: a short phone (375 x 667). Bowl zone 24% after the first pick, and the step
// row merges into the tabs row.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "f03",
  route: "/build",
  state: {
    ...initialState,
    step: "protein",
    bowl: {
      ...initialState.bowl,
      base: [{ id: "rice-jasmine", portion: "regular" }],
      protein: [{ id: "chicken-thigh", portion: "regular" }],
    },
  },
  viewport: { w: 375, h: 667 },
  flags: { art: "placeholder" },
  expect: {
    visible: ["header", "bowl", "meter", "tab-protein", "grid", "actionbar"],
    order: ["header", "bowl", "meter", "tabs", "grid", "actionbar"],
    zones: { header: 44, meter: 40, tabs: 40, actionbar: 60 },
    bowlZone: { pctOfViewport: 24 },
  },
  wireframe: "f03",
  spec: "Interaction details > Mobile layout (375)",
  harness: "app",
} satisfies Fixture;
