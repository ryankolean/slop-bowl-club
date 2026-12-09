// @ts-check
/// <reference types="vite/client" />
// Build-time renders (spec: Sharing > Link previews, "Archetype images are seeded"): the 12
// archetype previews, the 8 fallbacks (one per protein family plus a generic one), the archetype
// pages' OG images (T41 calls renderOgImage) and the home page's default OG image.
// This is a Vite module (the art manifest imports photos with `?url`): Vitest imports it
// directly, plain Node scripts go through `loadRenders()` in ./load.mjs.
import { DENY_KEYS, fallbackKey, imageKey } from "../../src/contracts/api.ts";
import { PREVIEW, PROTEIN_FAMILIES, ROUTES } from "../../src/contracts/constants.ts";
import { ARCHETYPES, INGREDIENTS } from "../../src/data/index.ts";
import { encode } from "../../src/lib/codec.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import { ART_VERSION } from "../../src/art/version.ts";
import { cardSvg } from "./card.mjs";
import { svgToJpeg, svgToPng } from "./raster.mjs";

export { ART_VERSION };

/** @typedef {import("../../src/contracts/domain.ts").Bowl} Bowl */
/** @typedef {import("../../src/contracts/domain.ts").ProteinFamily} ProteinFamily */

const BRAND = "Slop Bowl Club";
/** The home card's line (brand guide, section 9). */
const HOME_TAGLINE = "Build your slop.";
const TAGLINE =
  "Build your slop bowl: pick a base, a protein, veggies and a sauce, and watch it land.";

/** @type {Readonly<Record<ProteinFamily, string>>} */
const FAMILY_LABEL = {
  poultry: "chicken",
  beef: "beef",
  pork: "pork",
  seafood: "seafood",
  "soy-seitan": "tofu and seitan",
  "beans-legumes": "beans and lentils",
  "eggs-dairy": "eggs and paneer",
};

/** @type {Bowl} */
const EMPTY = { base: [], protein: [], veg: [], sauces: [] };

/**
 * The site host printed on the cards: the build's VITE_SITE_ORIGIN, or SITE_ORIGIN in the deploy
 * job's seed step. Never hard-coded (contracts, Constants); left off when neither is set.
 */
function host() {
  const origin = process.env["VITE_SITE_ORIGIN"] || process.env["SITE_ORIGIN"] || "";
  return origin.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

/** A plain bowl that shows the family: jasmine rice, the family's first protein, two veggies. */
function familyBowl(/** @type {ProteinFamily} */ family) {
  const protein = INGREDIENTS.find((i) => i.step === "protein" && i.family === family);
  if (!protein) throw new Error(`render: no protein in family ${family}`);
  /** @type {Bowl} */
  const bowl = {
    base: [{ id: "rice-jasmine", portion: "regular" }],
    protein: [{ id: protein.id, portion: "regular" }],
    veg: [
      { id: "corn", portion: "regular" },
      { id: "romaine", portion: "regular" },
    ],
    sauces: [],
  };
  return bowl;
}

/**
 * A bowl's 1200x630 link preview as JPEG (at most PREVIEW.maxBytes): the same card the browser
 * uploads, so a seeded archetype matches a user's own. `title` overrides the generated name, for
 * the archetype pages.
 * @param {Bowl} bowl @param {{ title?: string }} [opts] @returns {Promise<Uint8Array>}
 */
export async function renderOgImage(bowl, opts = {}) {
  const derived = deriveBowl(bowl);
  const svg = await cardSvg({
    bowl,
    derived,
    title: opts.title ?? derived.name,
    body: null,
    host: host(),
    path: ROUTES.share.replace(":code", encode(bowl)),
  });
  return svgToJpeg(svg, { maxBytes: PREVIEW.maxBytes });
}

/**
 * The image `/img/...` serves while a bowl has no stored preview: one per protein family, and a
 * generic one (an empty bowl) for invalid codes and stale versions.
 * @param {ProteinFamily | "generic"} family @returns {Promise<Uint8Array>}
 */
export async function renderFallbackImage(family) {
  const bowl = family === "generic" ? EMPTY : familyBowl(family);
  const body =
    family === "generic"
      ? TAGLINE
      : `A ${FAMILY_LABEL[family]} bowl, built one scoop at a time. Build yours.`;
  const svg = await cardSvg({
    bowl,
    derived: null,
    title: BRAND,
    body,
    host: host(),
  });
  return svgToJpeg(svg, { maxBytes: PREVIEW.maxBytes });
}

/** The home page's branded OG image (`/og-default.png`, named by index.html): a 1200x630 PNG. */
export async function renderDefaultOgImage() {
  const bowl = ARCHETYPES[0]?.bowl;
  const svg = await cardSvg({
    bowl: bowl ?? EMPTY,
    derived: bowl ? deriveBowl(bowl) : null,
    title: BRAND,
    body: HOME_TAGLINE,
    host: host(),
    stacked: true,
  });
  return svgToPng(svg);
}

/**
 * Everything `npm run seed` writes: the archetype previews under their deny-listed keys and the
 * fallbacks under their fallback keys, for this build's ART_VERSION.
 * @returns {Promise<{ key: string; body: Uint8Array }[]>}
 */
export async function seedImages() {
  const deny = DENY_KEYS(ART_VERSION);
  /** @type {{ key: string; body: Uint8Array }[]} */
  const out = [];
  for (const a of ARCHETYPES) {
    const key = imageKey(ART_VERSION, encode(a.bowl));
    if (!deny.has(key)) throw new Error(`render: ${a.slug} is not on the deny list`);
    out.push({ key, body: await renderOgImage(a.bowl) });
  }
  for (const f of [...PROTEIN_FAMILIES, /** @type {const} */ ("generic")]) {
    out.push({ key: fallbackKey(ART_VERSION, f), body: await renderFallbackImage(f) });
  }
  return out;
}
