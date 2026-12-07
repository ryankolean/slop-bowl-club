// W16 published bowl at desktop width (T51): the bowl, rating and actions on the left, the recipe
// on the right.
import type { Fixture } from "../../contracts/ui.ts";
import w16 from "./w16.ts";

export default {
  ...w16,
  id: "w16-desktop",
  viewport: { w: 1280, h: 800 },
  expect: {
    visible: ["header", "page-published", "published-name", "spoons", "published-build"],
  },
} satisfies Fixture;
