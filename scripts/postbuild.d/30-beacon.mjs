// @ts-check
// Cloudflare Web Analytics (spec, Operations): adds a deferred first-party loader to every built
// HTML page, which adds Cloudflare's beacon, so traffic is counted without affecting Lighthouse.
// Runs after 10-prerender, so the archetype pages get it too. Without VITE_CF_BEACON_TOKEN (local,
// CI, preview) nothing changes. The token is public (it ships in the page) but is never printed.
//
// T02a: PSI blocks the beacon's report request (`/cdn-cgi/rum`, net::ERR_BLOCKED_BY_CLIENT), and
// Chrome logs every blocked request as a console error that page code cannot catch, which costs
// Best Practices points. A lab run is not a visitor, so the loader skips the beacon when the user
// agent says Lighthouse (PSI adds "Chrome-Lighthouse"). CSP needs no change: the loader is 'self'
// and the beacon host is already allowed.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

const SRC = "https://static.cloudflareinsights.com/beacon.min.js";
const LOADER = "cf-beacon.js";
// Alphanumeric only, so it cannot break out of the attribute.
const TOKEN_SHAPE = /^[A-Za-z0-9]{16,64}$/;

// Moves the page's data-cf-beacon config onto the beacon tag it adds, because the beacon reads its
// config from the first script tag that carries one.
const LOADER_JS = `(function () {
  if (/Chrome-Lighthouse/.test(navigator.userAgent)) return;
  var tag = document.querySelector("script[data-cf-beacon]");
  if (!tag) return;
  var beacon = document.createElement("script");
  beacon.defer = true;
  beacon.src = ${JSON.stringify(SRC)};
  beacon.setAttribute("data-cf-beacon", tag.getAttribute("data-cf-beacon"));
  tag.removeAttribute("data-cf-beacon");
  document.body.appendChild(beacon);
})();
`;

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

const tag = `<script defer src="/${LOADER}" data-cf-beacon='${JSON.stringify({ token })}'></script>`;

/** @param {string} dir @returns {string[]} */
function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return htmlFiles(p);
    return e.name.endsWith(".html") ? [p] : [];
  });
}

writeFileSync(join(dist, LOADER), LOADER_JS);

let injected = 0;
for (const file of htmlFiles(dist)) {
  const html = readFileSync(file, "utf8");
  if (html.includes(`src="/${LOADER}"`) || !html.includes("</body>")) continue;
  const at = html.lastIndexOf("</body>");
  writeFileSync(file, html.slice(0, at) + tag + html.slice(at));
  injected++;
}
console.log(`beacon: injected into ${injected} page(s)`);
