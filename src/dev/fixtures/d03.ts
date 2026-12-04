// D03 desktop landing at 1280 x 800 (T38): headline and actions left, the finished hero bowl right
// (fixtures force reduced motion), and the archetype links as a 4-column row of cards below.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "d03",
  route: "/",
  state: initialState,
  viewport: { w: 1280, h: 800 },
  flags: { art: "placeholder" },
  expect: {
    visible: ["page-landing", "landing-title", "hero-bowl", "landing-build", "landing-surprise"],
  },
  wireframe: "d03",
  spec: "Goals 10 (landing moment); Layout (desktop); Reduced motion",
  harness: "app",
} satisfies Fixture;
