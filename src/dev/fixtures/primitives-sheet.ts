// The primitives gallery with the demo Sheet open (T21a). The Sheet demo opens itself on this
// fixture's path, since the harness does not take the fixture's overlay.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "primitives-sheet",
  route: "/build",
  state: initialState,
  overlay: "filters",
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: { visible: ["primitives-harness", "sheet-demo"] },
  harness: "primitives",
} satisfies Fixture;
