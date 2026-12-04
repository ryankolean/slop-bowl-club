// W12 Allergen legend as a bottom sheet (phones), opened on the Build page from the `legend` overlay.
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
  harness: "app",
} satisfies Fixture;
