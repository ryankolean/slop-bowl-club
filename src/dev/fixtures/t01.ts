// T01 Tablet portrait (768 x 1024): the F01 zones, 3 columns, bowl zone 28% capped at 360.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "t01",
  route: "/build",
  state: {
    ...initialState,
    step: "protein",
    bowl: {
      ...initialState.bowl,
      base: [{ id: "rice-jasmine", portion: "regular" }],
      protein: [{ id: "chicken-thigh", portion: "extra" }],
    },
  },
  viewport: { w: 768, h: 1024 },
  flags: { art: "placeholder" },
  expect: {
    visible: ["header", "bowl", "meter", "tab-protein", "steprow", "grid", "actionbar"],
    order: ["header", "bowl", "meter", "tabs", "steprow", "grid", "actionbar"],
    zones: { header: 44, meter: 40, tabs: 40, steprow: 40, actionbar: 60 },
    bowlZone: { pctOfViewport: 28 },
  },
  wireframe: "t01",
  spec: "Experience > Layout",
  harness: "app",
} satisfies Fixture;
