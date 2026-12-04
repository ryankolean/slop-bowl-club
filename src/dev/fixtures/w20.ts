// W20 frame B: offline. The banner sits under the header and building still works. The other frames
// (loading skeletons, no Web Share, toasts) are moments a still fixture cannot hold; their flows
// are in the T29, T30a and T36 specs.
import type { Fixture } from "../../contracts/ui.ts";
import f01 from "./f01.ts";

export default {
  id: "w20",
  route: "/build",
  state: f01.state,
  viewport: { w: 375, h: 812 },
  flags: { offline: true, art: "placeholder" },
  expect: { visible: ["header", "offline-banner", "bowl", "grid", "actionbar"] },
  wireframe: "w20",
  spec: "Empty, loading and error states; Offline",
  harness: "app",
} satisfies Fixture;
