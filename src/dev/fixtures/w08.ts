// W08 Reveal scrolled to the recipe on a phone: the compact bar pinned, servings, recipe, macros
// and the grocery list. `scroll` is the offset of the Reveal's own scroll container, applied by
// Reveal.harness.tsx.
import type { Fixture } from "../../contracts/ui.ts";
import { ARCHETYPES } from "../../data/index.ts";
import { initialState } from "../../state/reducer.ts";

const bowl = ARCHETYPES.find((a) => a.slug === "gochujang-beef")?.bowl ?? initialState.bowl;

export default {
  id: "w08",
  route: "/build",
  state: { ...initialState, bowl, step: "sauce", revealed: true },
  viewport: { w: 375, h: 812 },
  scroll: 690,
  flags: { art: "placeholder" },
  expect: { visible: ["reveal-bar", "servings", "recipe-bowl", "macros"] },
  wireframe: "w08",
  spec: "Experience > Reveal; Portions and grams; Interaction details > Mobile layout (375)",
  harness: "primitives",
} satisfies Fixture;
