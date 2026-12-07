// W15 Slop Feed at 1280: the same state as w15, with the cards in columns.
import type { Fixture } from "../../contracts/ui.ts";
import w15 from "./w15.ts";

export default {
  ...w15,
  id: "w15-desktop",
  viewport: { w: 1280, h: 800 },
} satisfies Fixture;
