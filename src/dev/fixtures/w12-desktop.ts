// W12 Allergen legend as a popover by its "?" button (desktop).
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w12-desktop",
  route: "/build",
  state: initialState,
  overlay: "legend",
  viewport: { w: 1280, h: 800 },
  flags: { art: "placeholder" },
  expect: { visible: ["popover-legend", "legend"] },
  wireframe: "w12",
  spec: "Diet and allergens > Legend; Mobile layout (375)",
  harness: "primitives",
} satisfies Fixture;
