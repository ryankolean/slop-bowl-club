// W10 right frame: a shared link whose code does not decode lands on "This bowl hit the floor" with
// Build your own. The left frame (a valid code's replay and Reveal) is w07-shared.
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

export default {
  id: "w10",
  route: "/s/not-a-bowl",
  state: initialState,
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder" },
  expect: { visible: ["header", "build-invalid", "build-invalid-own"] },
  wireframe: "w10",
  spec: "Sharing > Shared link arrival; Codec",
  harness: "app",
} satisfies Fixture;
