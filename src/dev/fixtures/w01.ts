// W01 landing at phone width (T38): headline and actions, the hero bowl finished (fixtures force
// reduced motion), the archetype links and the About footer link. A first-time visitor, so no My
// bowls. The hero archetype is seeded from the clock, which the visual harness fixes.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w01",
  route: "/",
  state: initialState,
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: {
    visible: ["page-landing", "landing-title", "hero-bowl", "landing-build", "landing-surprise"],
    order: ["landing-title", "hero-bowl", "landing-build", "landing-surprise"],
  },
  wireframe: "w01",
  spec: "Goals 10 (landing moment); Reduced motion; Layout (About in the landing footer)",
  harness: "app",
} satisfies Fixture;
