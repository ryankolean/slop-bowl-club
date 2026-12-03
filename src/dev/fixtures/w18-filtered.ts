// W18 right frame: edamame is in the bowl but Free of soy is on, so its wedge gets the dashed red
// outline and the "!" badge. Rendered by the primitives gallery until T30.
import type { Fixture } from "../../contracts/ui.ts";
import w18 from "./w18.ts";

export default {
  id: "w18-filtered",
  route: "/build",
  state: {
    ...w18.state,
    bowl: {
      base: [{ id: "rice-jasmine", portion: "regular" }],
      protein: [{ id: "chicken-thigh", portion: "regular" }],
      veg: [{ id: "edamame", portion: "regular" }],
      sauces: [],
    },
  },
  filters: { diet: "all", freeOf: ["soy"] },
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: { visible: ["bowl-stage", "bowl-badge-edamame"] },
  wireframe: "w18",
  spec: "Experience > Bowl composition (top-down): filtered items",
  harness: "primitives",
} satisfies Fixture;
