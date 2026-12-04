// W20 frame C on desktop: the same share sheet as a popover by Share image.
import type { Fixture } from "../../contracts/ui.ts";
import w20 from "./w20-share.ts";

export default {
  ...w20,
  id: "w20-share-desktop",
  viewport: { w: 1280, h: 800 },
  expect: {
    visible: ["popover-share", "share-sheet-link", "share-sheet-copy", "share-sheet-story"],
  },
} satisfies Fixture;
