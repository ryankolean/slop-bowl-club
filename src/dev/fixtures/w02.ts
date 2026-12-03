// W02 Builder: Base step, first visit. T21 and T30 take this fixture over as the builder lands
// and fill in `expect` (zones, order, bowl zone); until then it renders the placeholder shell.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w02",
  route: "/build",
  state: initialState,
  viewport: { w: 375, h: 812 },
  flags: { firstVisit: true, art: "placeholder" },
  expect: { visible: ["app-shell"] },
  wireframe: "w02",
  spec: "Experience > Layout; Interaction details > Mobile layout (375); First visit",
  harness: "app",
} satisfies Fixture;
