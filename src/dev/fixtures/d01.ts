// D01 Desktop sauce station: the station as the right pane with all five slot rows, the first
// sauce matched to Spicy mayo plus garlic. Rendered by the primitives gallery until T30 mounts it.
import type { Fixture } from "../../contracts/ui.ts";
import w06 from "./w06.ts";

export default {
  id: "d01",
  route: "/build",
  state: w06.state,
  viewport: { w: 1280, h: 800 },
  flags: { art: "placeholder" },
  expect: { visible: ["sauce-station", "sauce-slot-aromatic", "sauce-presets-more"] },
  wireframe: "d01",
  spec: "Experience > Sauce station; Interaction details > Layout (desktop)",
  harness: "primitives",
} satisfies Fixture;
