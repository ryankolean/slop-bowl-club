// W11 right frame: My bowls with nothing saved: the empty bowl, "Nothing yet" and "Build your
// slop". Clears sbc:v1:myBowls for its own fixture route only, so a reused browser profile cannot
// leak saved bowls into it.
import { STORAGE_KEYS } from "../../contracts/constants.ts";
import type { Fixture } from "../../contracts/ui.ts";
import { initialState } from "../../state/reducer.ts";

const ID = "w11-empty";

if (typeof window !== "undefined" && window.location.pathname === `/dev/fixture/${ID}`) {
  window.localStorage.removeItem(STORAGE_KEYS.local.myBowls);
}

export default {
  id: ID,
  route: "/my",
  state: initialState,
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder", standalone: false },
  expect: { visible: ["header", "page-my", "my-bowls-empty", "my-bowls-build", "my-about"] },
  wireframe: "w11",
  spec: "Empty, loading and error states (My bowls empty state)",
  harness: "app",
} satisfies Fixture;
