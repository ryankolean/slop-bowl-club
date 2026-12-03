// /about at phone width (T42): the Operations checklist sections, the inline legend and credits.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "about",
  route: "/about",
  state: initialState,
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: {
    visible: ["header", "page-about", "about-section-stored"],
  },
  spec: "Operations > About page",
  harness: "app",
} satisfies Fixture;
