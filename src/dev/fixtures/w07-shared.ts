// W07 on a shared link (/s/:code, not yet edited or saved): "Someone's slop bowl", Remix as the
// primary and Share image secondary (spec, First visit and Reveal action grouping).
import type { Fixture } from "../../contracts/ui.ts";
import { ARCHETYPES } from "../../data/index.ts";
import { initialState } from "../../state/reducer.ts";

const bowl = ARCHETYPES.find((a) => a.slug === "gochujang-beef")?.bowl ?? initialState.bowl;

export default {
  id: "w07-shared",
  route: "/build",
  state: { ...initialState, bowl, step: "sauce", revealed: true, source: "shared" },
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: {
    visible: ["reveal", "reveal-eyebrow", "reveal-remix"],
    order: ["reveal-name", "reveal-row-remix", "reveal-row-share"],
  },
  wireframe: "w07",
  spec: "Interaction details > First visit; Reveal action grouping",
  harness: "primitives",
} satisfies Fixture;
