// F02 Grid scrolled: the bowl zone collapses to 112 once the grid scrolls past 24 px.
// FixtureRoute does not apply `scroll` yet, so the collapsed state needs the harness to scroll
// [data-testid=grid]; unscrolled it shows the picked state.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "f02",
  route: "/build",
  state: {
    ...initialState,
    step: "veg",
    bowl: {
      ...initialState.bowl,
      base: [{ id: "rice-jasmine", portion: "regular" }],
      protein: [{ id: "chicken-thigh", portion: "regular" }],
      veg: [{ id: "broccoli", portion: "regular" }],
    },
  },
  viewport: { w: 375, h: 812 },
  scroll: 200,
  flags: { art: "placeholder" },
  expect: {
    visible: ["header", "bowl", "meter", "tab-veg", "steprow", "grid", "actionbar"],
    order: ["header", "bowl", "meter", "tabs", "steprow", "grid", "actionbar"],
    zones: { header: 44, meter: 40, tabs: 40, steprow: 40, actionbar: 60 },
  },
  wireframe: "f02",
  spec: "Interaction details > Mobile layout (375)",
  harness: "app",
} satisfies Fixture;
