// Contract C1 (docs/factory/contracts.md). Values are copied from the design spec; the contract
// test snapshots them, so any change shows up as a contract diff.
import type {
  Allergen,
  BuilderStep,
  Diet,
  Form,
  Portion,
  ProteinFamily,
  SauceComponent,
  Slot,
  SoundName,
} from "./domain.ts";

type Range = { readonly min: number; readonly max: number };

export const PORTION_MULT: Readonly<Record<Portion, number>> = {
  light: 0.5,
  regular: 1,
  extra: 1.5,
};

// Protein is 160 g, up from the spec's first 130 g: the spec's Macro sanity remedy (T08). At 130 g
// Mediterranean and Buffalo fell under 450 kcal; 160 g leaves room for re-sourced macros.
export const CATEGORY_GRAMS: Readonly<Record<BuilderStep, number>> = {
  base: 150,
  protein: 160,
  veg: 120,
  sauce: 40,
};

export const SELECTION: Readonly<Record<BuilderStep, Range>> = {
  base: { min: 1, max: 2 },
  protein: { min: 1, max: 2 },
  veg: { min: 0, max: 4 },
  sauce: { min: 1, max: 2 },
};

export const SLOT_LIMITS: Readonly<Record<Slot, Range>> = {
  base: { min: 1, max: 1 },
  heat: { min: 0, max: 2 },
  acid: { min: 0, max: 2 },
  sweet: { min: 0, max: 1 },
  aromatic: { min: 0, max: 3 },
};

export const MAX_SAUCE_COMPONENTS = 9;

// Array index = allergen bitmask bit. Append-only: reordering breaks stored M2 bitmasks.
export const ALLERGENS: readonly Allergen[] = [
  "peanut",
  "treenut",
  "sesame",
  "soy",
  "gluten",
  "dairy",
  "egg",
  "fish",
  "shellfish",
];

// A bowl's diet is the part with the highest rank.
export const DIET_RANK: Readonly<Record<Diet, number>> = { vegan: 0, vegetarian: 1, omni: 2 };

export const PROTEIN_FAMILIES: readonly ProteinFamily[] = [
  "poultry",
  "beef",
  "pork",
  "seafood",
  "soy-seitan",
  "beans-legumes",
  "eggs-dairy",
];

export const SERVINGS: Range = { min: 1, max: 7 };

// The dev-only /dev/fixture/:id lives in src/dev/routes.ts, never here.
export const ROUTES = {
  home: "/",
  build: "/build",
  share: "/s/:code",
  archetype: "/bowls/:slug",
  about: "/about",
  myBowls: "/my",
  feed: "/feed", // M2
  published: "/b/:id", // M2
} as const;

export const STORAGE_KEYS = {
  local: {
    myBowls: "sbc:v1:myBowls",
    filters: "sbc:v1:filters",
    anonId: "sbc:v1:anonId",
    uploaded: "sbc:v1:uploaded",
    sound: "sbc:v1:sound",
    shortcuts: "sbc:v1:shortcuts",
    installSnoozeUntil: "sbc:v1:installSnoozeUntil",
  },
  session: { draft: "sbc:v1:draft" },
} as const;

export const EVENT_NAMES = {
  client: ["build_completed", "share_image", "share_link", "image_saved", "video_saved"],
  server: ["publish", "rating"],
} as const;
export type EventName = (typeof EVENT_NAMES.client)[number];
export type ServerEventName = (typeof EVENT_NAMES.server)[number];

export const HEADERS = {
  anonId: "X-Anon-Id",
  adminKey: "X-Admin-Key",
  turnstileToken: "X-Turnstile-Token",
} as const;

export const TURNSTILE_ACTIONS = ["img", "publish", "rate"] as const;
export type TurnstileAction = (typeof TURNSTILE_ACTIONS)[number];

export const RATE_LIMITS = {
  images: { perHour: 30, perDay: 100 },
  publishes: { perHour: 10 },
  ratings: { perHour: 60 },
  eventBatches: { perHour: 10 },
  burstPerMinute: 10,
} as const;

export const CAPS = {
  imageObjects: 30_000,
  imageBytes: { d1: 450_000_000, r2: 4_000_000_000 },
  d1RowsWrittenSoft: 60_000,
} as const;

export const PREVIEW = {
  w: 1200,
  h: 630,
  maxBytes: 204_800,
  quality: 0.8,
  cards: { story: { w: 1080, h: 1920 }, square: { w: 1080, h: 1080 } },
} as const;

export const BAYES = { m: 3.5, C: 5 } as const; // M2

// A proposal: the values may change, but there is only this one table. Sauce styles share it.
export const FORM_SOUND: Readonly<Record<Form | NonNullable<SauceComponent["style"]>, SoundName>> =
  {
    grain: "rustle",
    chunk: "thud",
    slice: "plop",
    shred: "rustle",
    round: "plop",
    floret: "plop",
    drizzle: "drizzle",
    dollop: "squelch",
  };

// Vite replaces import.meta.env at build time. The Worker and Node scripts have none, so the
// read is guarded; the Worker takes its origin from env.SITE_ORIGIN (C11) instead.
const viteEnv = (import.meta as { env?: Record<string, unknown> }).env;
const envString = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);

export const SITE_ORIGIN = envString(viteEnv?.["VITE_SITE_ORIGIN"]);
// Local and CI use the invisible test key 1x00000000000000000000BB.
export const TURNSTILE_SITE_KEY = envString(viteEnv?.["VITE_TURNSTILE_SITE_KEY"]);
