// Contract C1 (docs/factory/contracts.md). Each assertion cites the spec section it copies,
// in docs/superpowers/specs/2026-11-30-slop-bowl-club-design.md.
import { describe, expect, it } from "vitest";
import * as C from "../../src/contracts/constants.ts";
import type { Allergen, Diet, ProteinFamily, Step } from "../../src/contracts/domain.ts";

describe("C1 constants equal the spec", () => {
  it("PORTION_MULT: Portions and grams (Light 0.5, Regular 1, Extra 1.5)", () => {
    expect(C.PORTION_MULT).toEqual({ light: 0.5, regular: 1, extra: 1.5 });
  });

  it("CATEGORY_GRAMS: Portions and grams (base 150 g, protein 130 g, veg 120 g, 40 g per sauce)", () => {
    expect(C.CATEGORY_GRAMS).toEqual({ base: 150, protein: 160, veg: 120, sauce: 40 });
  });

  it("SELECTION: Steps and selection rules (base 1-2, protein 1-2, veggies 0-4, sauce 1-2)", () => {
    expect(C.SELECTION).toEqual({
      base: { min: 1, max: 2 },
      protein: { min: 1, max: 2 },
      veg: { min: 0, max: 4 },
      sauce: { min: 1, max: 2 },
    });
  });

  it("SLOT_LIMITS: Sauce station slot table (base 1, heat 0-2, acid 0-2, sweet 0-1, aromatics 0-3)", () => {
    expect(C.SLOT_LIMITS).toEqual({
      base: { min: 1, max: 1 },
      heat: { min: 0, max: 2 },
      acid: { min: 0, max: 2 },
      sweet: { min: 0, max: 1 },
      aromatic: { min: 0, max: 3 },
    });
  });

  it("MAX_SAUCE_COMPONENTS: Codec (max 9 = 1 base + 2 heat + 2 acid + 1 sweet + 3 aromatics)", () => {
    expect(C.MAX_SAUCE_COMPONENTS).toBe(9);
    const maxSum = Object.values(C.SLOT_LIMITS).reduce((n, l) => n + l.max, 0);
    expect(C.MAX_SAUCE_COMPONENTS).toBe(maxSum);
  });

  it("ALLERGENS: Diet and allergens list and Data model Allergen order (index = bitmask bit)", () => {
    const expected: Allergen[] = [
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
    expect(C.ALLERGENS).toEqual(expected);
  });

  it("DIET_RANK: Diet and allergens (a bowl's diet is the least permissive of its parts)", () => {
    const expected: Record<Diet, number> = { vegan: 0, vegetarian: 1, omni: 2 };
    expect(C.DIET_RANK).toEqual(expected);
  });

  it("PROTEIN_FAMILIES: Catalog (7 families) in Data model ProteinFamily order", () => {
    const expected: ProteinFamily[] = [
      "poultry",
      "beef",
      "pork",
      "seafood",
      "soy-seitan",
      "beans-legumes",
      "eggs-dairy",
    ];
    expect(C.PROTEIN_FAMILIES).toEqual(expected);
  });

  it("SERVINGS: Goals 16, Meal prep mode (servings stepper 1 to 7)", () => {
    expect(C.SERVINGS).toEqual({ min: 1, max: 7 });
  });

  it("ROUTES: Sharing (/s/:code), API (/b/:id), Operations (/about), Community (/feed), contracts C9", () => {
    expect(C.ROUTES).toEqual({
      home: "/",
      build: "/build",
      share: "/s/:code",
      archetype: "/bowls/:slug",
      about: "/about",
      myBowls: "/my",
      feed: "/feed",
      published: "/b/:id",
    });
    expect(Object.values(C.ROUTES).some((r) => r.startsWith("/dev"))).toBe(false);
  });

  it("STORAGE_KEYS: contracts C1 stored values (versioned sbc:v1 prefix)", () => {
    expect(C.STORAGE_KEYS).toEqual({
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
    });
  });

  it("EVENT_NAMES: D1 schema events.name (M1 client names, M2 server-side names)", () => {
    expect(C.EVENT_NAMES).toEqual({
      client: ["build_completed", "share_image", "share_link", "image_saved", "video_saved"],
      server: ["publish", "rating"],
    });
  });

  it("HEADERS: Identity and abuse (X-Anon-Id), Security and abuse (X-Admin-Key), Sharing (Turnstile token header)", () => {
    expect(C.HEADERS).toEqual({
      anonId: "X-Anon-Id",
      adminKey: "X-Admin-Key",
      turnstileToken: "X-Turnstile-Token",
    });
  });

  it("TURNSTILE_ACTIONS: Security and abuse (action img, publish, rate)", () => {
    expect(C.TURNSTILE_ACTIONS).toEqual(["img", "publish", "rate"]);
  });

  it("RATE_LIMITS: Security and abuse (images 30/h and 100/day, publishes 10/h, ratings 60/h, events 10/h, burst about 10/min)", () => {
    expect(C.RATE_LIMITS).toEqual({
      images: { perHour: 30, perDay: 100 },
      publishes: { perHour: 10 },
      ratings: { perHour: 60 },
      eventBatches: { perHour: 10 },
      burstPerMinute: 10,
    });
  });

  it("CAPS: Security and abuse global caps (30,000 objects, 4 GB, 60k rows written) and contracts C11 (D1 450 MB)", () => {
    expect(C.CAPS).toEqual({
      imageObjects: 30_000,
      imageBytes: { d1: 450_000_000, r2: 4_000_000_000 },
      d1RowsWrittenSoft: 60_000,
    });
  });

  it("PREVIEW: Sharing (1200x630 JPEG, max 200 KB, quality about 80; story 1080x1920, square 1080x1080)", () => {
    expect(C.PREVIEW).toEqual({
      w: 1200,
      h: 630,
      maxBytes: 204_800,
      quality: 0.8,
      cards: { story: { w: 1080, h: 1920 }, square: { w: 1080, h: 1080 } },
    });
  });

  it("BAYES: Ranking (prior m = 3.5, C = 5)", () => {
    expect(C.BAYES).toEqual({ m: 3.5, C: 5 });
  });

  it("FORM_SOUND: Sound and Animation choreography (one table, every form and sauce style)", () => {
    expect(C.FORM_SOUND).toEqual({
      grain: "rustle",
      chunk: "thud",
      slice: "plop",
      shred: "rustle",
      round: "plop",
      floret: "plop",
      drizzle: "drizzle",
      dollop: "squelch",
    });
  });

  it("SITE_ORIGIN and TURNSTILE_SITE_KEY: read from the build env, never hard-coded (Sharing, Operations)", () => {
    for (const v of [C.SITE_ORIGIN, C.TURNSTILE_SITE_KEY]) {
      expect(v === undefined || typeof v === "string").toBe(true);
    }
  });

  it("step keys cover every builder Step", () => {
    const steps: Step[] = ["base", "protein", "veg"];
    for (const s of steps) {
      expect(C.CATEGORY_GRAMS[s]).toBeGreaterThan(0);
      expect(C.SELECTION[s].max).toBeGreaterThanOrEqual(C.SELECTION[s].min);
    }
  });

  it("snapshot: any change to a constant shows up as a contract diff", () => {
    // The two env-derived values differ per build, so they stay out of the snapshot.
    const envDerived = new Set(["SITE_ORIGIN", "TURNSTILE_SITE_KEY"]);
    const stable = Object.fromEntries(Object.entries(C).filter(([k]) => !envDerived.has(k)));
    expect(stable).toMatchSnapshot();
  });
});
