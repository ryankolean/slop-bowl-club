// N01 A: in a browser tab, after a second saved bowl, My bowls shows the install card. A fixture has
// no storage field (C9) and headless browsers never fire Chrome's install prompt, so on its own
// fixture route this module seeds two saved bowls and dispatches the `beforeinstallprompt` Chrome
// would (src/install/capture.ts, imported first by main.tsx, is already listening).
import { STORAGE_KEYS } from "../../contracts/constants.ts";
import type { SavedBowl } from "../../contracts/domain.ts";
import type { Fixture } from "../../contracts/ui.ts";
import { ARCHETYPES } from "../../data/index.ts";
import { encode } from "../../lib/codec.ts";
import { deriveBowl } from "../../lib/derive.ts";
import { initialState } from "../../state/reducer.ts";

const ID = "n01";

const BOWLS: SavedBowl[] = ARCHETYPES.slice(0, 2).map((a, i) => ({
  code: encode(a.bowl),
  name: deriveBowl(a.bowl).name,
  savedAt: Date.UTC(2026, 10, 30 - 2 * i, 12),
}));

if (typeof window !== "undefined" && window.location.pathname === `/dev/fixture/${ID}`) {
  window.localStorage.setItem(STORAGE_KEYS.local.myBowls, JSON.stringify(BOWLS));
  window.localStorage.removeItem(STORAGE_KEYS.local.installSnoozeUntil);
  const prompt = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
    prompt: () => Promise.resolve(),
    userChoice: Promise.resolve({ outcome: "dismissed" as const, platform: "web" }),
  });
  window.dispatchEvent(prompt);
}

export default {
  id: ID,
  route: "/my",
  state: initialState,
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder", standalone: false },
  expect: {
    visible: ["header", "page-my", "my-bowls", "install-card", "install-card-add"],
    order: ["my-bowls", "install-card", "my-about"],
  },
  wireframe: "n01",
  spec: "Install and native apps",
  harness: "app",
} satisfies Fixture;
