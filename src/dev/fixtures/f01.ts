// F01 Mobile builder anatomy: /build at 375 x 812 after the first pick, on the Protein step.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "f01",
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
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: {
    visible: ["header", "bowl", "meter", "tab-protein", "steprow", "grid", "actionbar"],
    order: ["header", "bowl", "meter", "tabs", "steprow", "grid", "actionbar"],
    zones: { header: 44, meter: 40, tabs: 40, steprow: 40, actionbar: 60 },
    bowlZone: { pctOfViewport: 28 },
  },
  wireframe: "f01",
  spec: "Interaction details > Mobile layout (375)",
  harness: "app",
} satisfies Fixture;
