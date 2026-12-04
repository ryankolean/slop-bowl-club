// W11 left frame: My bowls with two saved bowls and one whose code no longer decodes (greyed, "Can't
// rebuild this one", Remove). A fixture has no storage field (C9), so this module seeds
// sbc:v1:myBowls itself, only when its own fixture route is the page being opened.
import { STORAGE_KEYS } from "../../contracts/constants.ts";
import type { SavedBowl } from "../../contracts/domain.ts";
import type { Fixture } from "../../contracts/ui.ts";
import { ARCHETYPES } from "../../data/index.ts";
import { encode } from "../../lib/codec.ts";
import { deriveBowl } from "../../lib/derive.ts";
import { initialState } from "../../state/reducer.ts";

const ID = "w11";

function saved(slug: string, day: number): SavedBowl[] {
  const a = ARCHETYPES.find((x) => x.slug === slug);
  if (!a) return [];
  return [
    { code: encode(a.bowl), name: deriveBowl(a.bowl).name, savedAt: Date.UTC(2026, 10, day, 12) },
  ];
}

const BOWLS: SavedBowl[] = [
  ...saved("gochujang-beef", 30),
  ...saved(ARCHETYPES[1]?.slug ?? "", 28),
  { code: "AQEB_gone", name: "Tahini Situation", savedAt: Date.UTC(2026, 10, 20, 12) },
];

if (typeof window !== "undefined" && window.location.pathname === `/dev/fixture/${ID}`) {
  window.localStorage.setItem(STORAGE_KEYS.local.myBowls, JSON.stringify(BOWLS));
}

export default {
  id: ID,
  route: "/my",
  state: initialState,
  viewport: { w: 375, h: 812 },
  flags: { art: "placeholder", standalone: false },
  expect: {
    visible: ["header", "page-my", "my-bowls", "my-bowls-row-AQEB_gone", "my-about"],
    order: ["my-bowls", "my-about"],
  },
  wireframe: "w11",
  spec: "Goals 9 (My bowls); Empty, loading and error states",
  harness: "app",
} satisfies Fixture;
