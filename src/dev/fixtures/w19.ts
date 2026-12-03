// W19 Component states: the ingredient card's default, selected, filtered, at-limit and art-failed
// states side by side, plus the tags and the portion control (primitives gallery).
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w19",
  route: "/build",
  state: initialState,
  viewport: { w: 1280, h: 800 },
  flags: { art: "placeholder" },
  expect: { visible: ["card-states", "card-state-default", "card-state-selected"] },
  wireframe: "w19",
  spec: "Interaction details > Cards and portions; Allergen tag contrast",
  harness: "primitives",
} satisfies Fixture;
