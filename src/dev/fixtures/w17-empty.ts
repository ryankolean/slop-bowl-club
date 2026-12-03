// W17 Sauce step before a sauce: "Open sauce station" and the quick picks.
import type { Fixture } from "../../contracts/ui.ts";
import w06 from "./w06.ts";

export default {
  id: "w17-empty",
  route: "/build",
  state: { ...w06.state, draft: null },
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: { visible: ["sauce-pad-open", "sauce-pad-quick-spicy-mayo"] },
  wireframe: "w17",
  spec: "Experience > Builder steps (Sauce step panel)",
  harness: "primitives",
} satisfies Fixture;
