// W07 Reveal (top) on a phone. The shell does not mount the Reveal until T30, so this renders
// through the gallery harness: Reveal.harness.tsx shows the Reveal full screen on this path.
import type { Fixture } from "../../contracts/ui.ts";
import { ARCHETYPES } from "../../data/index.ts";
import { initialState } from "../../state/reducer.ts";

const bowl = ARCHETYPES.find((a) => a.slug === "gochujang-beef")?.bowl ?? initialState.bowl;

export default {
  id: "w07",
  route: "/build",
  state: { ...initialState, bowl, step: "sauce", revealed: true },
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: {
    visible: ["reveal", "reveal-name", "reveal-share-image"],
    order: ["reveal-art", "reveal-name", "reveal-row-share", "reveal-row-keep", "reveal-row-bowl"],
  },
  wireframe: "w07",
  spec: "Experience > Reveal; Interaction details > Reveal action grouping, Focus management",
  harness: "primitives",
} satisfies Fixture;
