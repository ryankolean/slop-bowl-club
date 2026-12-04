// D01 Desktop sauce station: the station as the right pane beside the bowl, the first sauce matched
// to Spicy mayo plus garlic. The Build page opens the station as the side pane at desktop widths
// from the fixture's `sauce` overlay; below 1024 px the same state is the W06 sheet. In the app's
// half-width pane at 1280 x 800 the Sweet and Aromatics rows sit below the pane's fold and the pane
// scrolls to them, so `expect` lists what is in view and sauce-station.spec.ts scrolls to the rest.
import type { Fixture } from "../../contracts/ui.ts";
import w06 from "./w06.ts";

export default {
  id: "d01",
  route: "/build",
  state: w06.state,
  overlay: "sauce",
  viewport: { w: 1280, h: 800 },
  flags: { art: "placeholder" },
  expect: { visible: ["sauce-station", "sauce-slot-base", "sauce-presets-more", "sauce-commit"] },
  wireframe: "d01",
  spec: "Experience > Sauce station; Interaction details > Layout (desktop)",
  harness: "app",
} satisfies Fixture;
