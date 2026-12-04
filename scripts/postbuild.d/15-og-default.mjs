// @ts-check
// The home page's OG image (spec: Sharing, "Default OG"): index.html names /og-default.png, and
// this writes it into dist/ as a 1200x630 PNG rendered in Node from the art module.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { loadRenders } from "../render/load.mjs";

const { values } = parseArgs({
  options: {
    dist: { type: "string", default: fileURLToPath(new URL("../../dist/", import.meta.url)) },
  },
});
const dist = String(values.dist);

const { renderDefaultOgImage } = await loadRenders();
const png = await renderDefaultOgImage();
mkdirSync(dist, { recursive: true });
writeFileSync(join(dist, "og-default.png"), png);
console.log(`og-default: wrote og-default.png (${String(png.byteLength)} bytes)`);
