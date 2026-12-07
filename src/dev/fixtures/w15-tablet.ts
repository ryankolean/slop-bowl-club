// W15 Slop Feed at 768: the same state as w15, with the family chips wrapping instead of scrolling.
import type { Fixture } from "../../contracts/ui.ts";
import w15 from "./w15.ts";

export default {
  ...w15,
  id: "w15-tablet",
  viewport: { w: 768, h: 1024 },
} satisfies Fixture;
