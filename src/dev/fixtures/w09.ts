// W09 Share outputs: the story and square image cards and the 1200x630 link preview, rendered in
// the browser by the export render (T35 renderCard) from the Gochujang beef archetype. Gallery
// harness: ShareSheet.harness.tsx shows the three images on this path.
import type { Fixture } from "../../contracts/ui.ts";
import { ARCHETYPES } from "../../data/index.ts";
import { initialState } from "../../state/reducer.ts";

const bowl = ARCHETYPES.find((a) => a.slug === "gochujang-beef")?.bowl ?? initialState.bowl;

export default {
  id: "w09",
  route: "/build",
  state: { ...initialState, bowl, step: "sauce", revealed: true },
  viewport: { w: 1280, h: 800 },
  flags: { art: "placeholder" },
  expect: {
    visible: [
      "share-outputs",
      "share-outputs-story",
      "share-outputs-square",
      "share-outputs-preview",
    ],
  },
  wireframe: "w09",
  spec: "Sharing > Image cards, Unique-bowl image cache; Export render",
  harness: "primitives",
} satisfies Fixture;
