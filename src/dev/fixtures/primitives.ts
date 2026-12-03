// Component gallery for pieces built before the shell (T21a Sheet, Popover, Scrim and later
// primitives). Entries come from src/components/**/*.harness.tsx; see PrimitivesHarness.tsx.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "primitives",
  route: "/build",
  state: initialState,
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: { visible: ["primitives-harness"] },
  harness: "primitives",
} satisfies Fixture;
