// W20 frame C: no Web Share with files (most desktop browsers, some Android webviews). Share image
// opens this sheet: the link, Copy link, and the square and story downloads. Save video shows only
// where the browser can encode H.264 (T45), so it is left out of `expect`.
import type { Fixture } from "../../contracts/ui.ts";
import w07 from "./w07.ts";

export default {
  id: "w20-share",
  route: "/build",
  state: w07.state,
  overlay: "share",
  viewport: { w: 375, h: 812 },
  flags: { noWebShare: true, art: "placeholder" },
  expect: {
    visible: [
      "sheet-share",
      "share-sheet-link",
      "share-sheet-copy",
      "share-sheet-square",
      "share-sheet-story",
    ],
    order: ["share-sheet-link", "share-sheet-copy", "share-sheet-square"],
  },
  wireframe: "w20",
  spec: "Sharing > Share actions; Empty, loading and error states",
  harness: "app",
} satisfies Fixture;
