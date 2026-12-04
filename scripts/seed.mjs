// @ts-check
// `npm run seed`: the deploy job's "Seed images" step, after `wrangler deploy` (spec: "Archetype
// images are seeded"). Renders the 12 archetype previews and the 8 fallbacks for this build's
// ART_VERSION and writes them through the admin route. Needs SITE_ORIGIN and SBC_ADMIN_KEY; it is
// never run by hand against production.
import { loadRenders } from "./render/load.mjs";
import { seed } from "./render/seed.mjs";

const origin = process.env["SITE_ORIGIN"] ?? "";
const adminKey = process.env["SBC_ADMIN_KEY"] ?? "";
if (!origin || !adminKey) {
  console.error("seed: SITE_ORIGIN and SBC_ADMIN_KEY must both be set (the deploy job sets them)");
  process.exit(1);
}

try {
  const { ART_VERSION, seedImages } = await loadRenders();
  const images = await seedImages();
  const n = await seed({ origin, adminKey, artVersion: ART_VERSION, images });
  console.log(`seed: wrote ${String(n)} images for art version ${ART_VERSION}`);
} catch (e) {
  console.error(e instanceof Error ? e.message : "seed: failed");
  process.exit(1);
}
