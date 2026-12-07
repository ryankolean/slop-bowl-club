// W16 published bowl at tablet width (T51): the same post as w16, one centered column.
import type { Fixture } from "../../contracts/ui.ts";
import w16 from "./w16.ts";

export default {
  ...w16,
  id: "w16-tablet",
  viewport: { w: 768, h: 1024 },
} satisfies Fixture;
