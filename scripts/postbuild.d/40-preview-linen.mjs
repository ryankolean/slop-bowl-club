// @ts-check
// Temporary (T65): delete this file and its test once the redesign is on main.
// preview-deploy.yml runs main's scripts/art/build-manifest.mjs on this branch's src, and main's
// script stops without a "linen" placeholder. The redesign has no linen, and the contract tests
// count the files in src/art/placeholders, so nothing is committed there: a preview build
// (SBC_NOINDEX=1, set only by preview.yml) adds a copy of the bowl placeholder under that name after
// dist is built and before src is packed. No page can show it.
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    placeholders: {
      type: "string",
      default: fileURLToPath(new URL("../../src/art/placeholders/", import.meta.url)),
    },
  },
});
const dir = String(values.placeholders);

if (process.env["SBC_NOINDEX"] === "1") {
  const path = join(dir, "credits.json");
  /** @type {{ id: string }[]} */
  const credits = JSON.parse(readFileSync(path, "utf8"));
  const bowl = credits.find((c) => c.id === "bowl");
  if (!bowl) {
    console.error("preview-linen: placeholders/credits.json has no entry for bowl");
    process.exit(1);
  }
  copyFileSync(join(dir, "bowl.webp"), join(dir, "linen.webp"));
  const others = credits.filter((c) => c.id !== "linen");
  writeFileSync(path, `${JSON.stringify([...others, { ...bowl, id: "linen" }], null, 1)}\n`);
  console.log("preview-linen: added a linen placeholder for main's art:manifest");
}
