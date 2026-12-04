// W03 Protein picked, portion set: chicken thigh at Extra, on the Build page's Protein step.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w03",
  route: "/build",
  state: {
    ...initialState,
    step: "protein",
    bowl: {
      base: [{ id: "rice-jasmine", portion: "regular" }],
      protein: [{ id: "chicken-thigh", portion: "extra" }],
      veg: [],
      sauces: [],
    },
    seq: 2,
  },
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: { visible: ["tab-protein", "card-chicken-thigh", "card-chicken-thigh-check"] },
  wireframe: "w03",
  spec: "Interaction details > Cards and portions",
  harness: "app",
} satisfies Fixture;
