// W12 Allergen legend as a bottom sheet (phones). The Legend gallery entry opens itself on this
// path; T30 moves it to the app once the step row's "?" exists.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w12",
  route: "/build",
  state: initialState,
  overlay: "legend",
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: { visible: ["sheet-legend", "legend"] },
  wireframe: "w12",
  spec: "Diet and allergens > Legend; Mobile layout (375)",
  harness: "primitives",
} satisfies Fixture;
