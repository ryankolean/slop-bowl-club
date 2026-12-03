// @ts-check
// Cloudflare Web Analytics (spec, Operations): adds the deferred beacon script to every built HTML
// page, so traffic is counted without affecting Lighthouse. Runs after 10-prerender, so the
// archetype pages get it too. Without VITE_CF_BEACON_TOKEN (local, CI, preview) nothing changes.
// The token is public (it ships in the page) but is never printed anyway.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

const SRC = "https://static.cloudflareinsights.com/beacon.min.js";
// Alphanumeric only, so it cannot break out of the attribute.
const TOKEN_SHAPE = /^[A-Za-z0-9]{16,64}$/;

const { values } = parseArgs({
  options: { dist: { type: "string", default: new URL("../../dist/", import.meta.url).pathname } },
});
const dist = String(values.dist);
const token = process.env["VITE_CF_BEACON_TOKEN"] ?? "";

if (token === "") {
  console.log("beacon: VITE_CF_BEACON_TOKEN unset, skipped");
  process.exit(0);
}
if (!TOKEN_SHAPE.test(token)) {
  console.error("beacon: VITE_CF_BEACON_TOKEN is not a 16 to 64 character alphanumeric token");
  process.exit(1);
}

const tag = `<script defer src="${SRC}" data-cf-beacon='${JSON.stringify({ token })}'></script>`;

/** @param {string} dir @returns {string[]} */
function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return htmlFiles(p);
    return e.name.endsWith(".html") ? [p] : [];
  });
}

let injected = 0;
for (const file of htmlFiles(dist)) {
  const html = readFileSync(file, "utf8");
  if (html.includes(SRC) || !html.includes("</body>")) continue;
  const at = html.lastIndexOf("</body>");
  writeFileSync(file, html.slice(0, at) + tag + html.slice(at));
  injected++;
}
console.log(`beacon: injected into ${injected} page(s)`);
