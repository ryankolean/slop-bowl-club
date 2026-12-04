// W17 Sauce step after one sauce: its summary card and "Add a second sauce". The `w17-empty`
// variant (gallery only) is the launch pad before a sauce. Rendered on the Build page's Sauce step.
import type { Fixture } from "../../contracts/ui.ts";
import w06 from "./w06.ts";

export default {
  id: "w17",
  route: "/build",
  state: {
    ...w06.state,
    bowl: { ...w06.state.bowl, sauces: [["s-kewpie", "s-sriracha", "s-lime", "s-garlic"]] },
    draft: null,
  },
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: { visible: ["sauce-summary-0", "sauce-pad-add-second"] },
  wireframe: "w17",
  spec: "Experience > Builder steps (Sauce step panel); Sauce station",
  harness: "app",
} satisfies Fixture;
