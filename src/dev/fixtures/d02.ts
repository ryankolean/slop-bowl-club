// D02 desktop Reveal at 1280 x 800 with 2 servings: two panes, the recipe pane fully visible
// without scrolling (spec, Layout).
import type { Fixture } from "../../contracts/ui.ts";
import { ARCHETYPES } from "../../data/index.ts";
import { initialState } from "../../state/reducer.ts";

const bowl = ARCHETYPES.find((a) => a.slug === "gochujang-beef")?.bowl ?? initialState.bowl;

export default {
  id: "d02",
  route: "/build",
  state: { ...initialState, bowl, step: "sauce", revealed: true, servings: 2 },
  viewport: { w: 1280, h: 800 },
  flags: { art: "placeholder" },
  expect: {
    visible: ["reveal-art", "reveal-name", "reveal-row-share", "reveal-recipe", "grocery"],
  },
  wireframe: "d02",
  spec: "Experience > Layout (desktop Reveal); Reveal; Reveal action grouping",
  harness: "primitives",
} satisfies Fixture;
