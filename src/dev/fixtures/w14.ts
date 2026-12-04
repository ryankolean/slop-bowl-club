// W14 Desktop builder at 1280: the bowl and meter fill the left pane, the tabs, inline filter chips
// and card grid the right, on the Protein step with chicken thigh at Extra.
import type { Fixture } from "../../contracts/ui.ts";
import w03 from "./w03.ts";

export default {
  id: "w14",
  route: "/build",
  state: w03.state,
  viewport: { w: 1280, h: 800 },
  flags: { art: "placeholder" },
  expect: {
    visible: [
      "header",
      "bowl",
      "meter",
      "tab-protein",
      "filterbar",
      "grid",
      "card-chicken-thigh-check",
      "actionbar",
    ],
  },
  wireframe: "w14",
  spec: "Interaction details > Layout (desktop)",
  harness: "app",
} satisfies Fixture;
