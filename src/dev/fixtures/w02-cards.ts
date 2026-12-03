// W02 Builder, Base step: the card grid on first visit (no picks). `w02` itself stays the app
// fixture (tests/contract/fixtures.test.ts pins it); until the Build page lands (T30) the cards
// render here through the primitives gallery, which reads this path.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w02-cards",
  route: "/build",
  state: initialState,
  viewport: { w: 375, h: 812 },
  flags: { firstVisit: true, art: "placeholder" },
  expect: { visible: ["cards-demo", "card-rice-jasmine"] },
  wireframe: "w02",
  spec: "Interaction details > Cards and portions",
  harness: "primitives",
} satisfies Fixture;
