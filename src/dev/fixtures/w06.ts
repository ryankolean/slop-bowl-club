// W06 Sauce station sheet: the first sauce mid-build, matched to Spicy mayo with garlic as the one
// extra, so the "Named it!" stamp and the highlighted extra show. The Build page opens the station
// as a sheet on phones from the fixture's `sauce` overlay.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w06",
  route: "/build",
  state: {
    ...initialState,
    step: "sauce",
    bowl: {
      base: [{ id: "rice-jasmine", portion: "regular" }],
      protein: [{ id: "chicken-breast", portion: "regular" }],
      veg: [
        { id: "broccoli", portion: "regular" },
        { id: "corn", portion: "regular" },
      ],
      sauces: [],
    },
    draft: { components: ["s-kewpie", "s-sriracha", "s-lime", "s-garlic"], editing: null },
  },
  overlay: "sauce",
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: { visible: ["sheet-sauce", "sauce-stamp", "sauce-commit"] },
  wireframe: "w06",
  spec: "Experience > Sauce station; Interaction details > Mobile layout (375), Focus management",
  harness: "app",
} satisfies Fixture;
