// W02 Builder: Base step, first visit, an empty bowl: the bowl zone is open at 40%, with the
// first-visit prompt under the bowl (T30b). The 4 s wiggle never plays under reduced motion.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w02",
  route: "/build",
  state: initialState,
  viewport: { w: 375, h: 812 },
  flags: { firstVisit: true, art: "placeholder" },
  expect: {
    visible: [
      "header",
      "bowl",
      "meter",
      "tab-base",
      "steprow",
      "grid",
      "actionbar",
      "first-visit-prompt",
    ],
    order: ["header", "bowl", "meter", "tabs", "steprow", "grid", "actionbar"],
    zones: { header: 44, meter: 40, tabs: 40, steprow: 40, actionbar: 60 },
    bowlZone: { pctOfViewport: 40 },
  },
  wireframe: "w02",
  spec: "Experience > Layout; Interaction details > Mobile layout (375); First visit",
  harness: "app",
} satisfies Fixture;
