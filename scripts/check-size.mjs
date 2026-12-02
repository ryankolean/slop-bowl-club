// @ts-check
// Gzip budget for the initial JS: every module script and modulepreload in dist/index.html.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const BUDGET_KB = 200;
const dist = new URL("../dist/", import.meta.url).pathname;
const html = readFileSync(join(dist, "index.html"), "utf8");

const srcs = new Set();
for (const m of html.matchAll(/<script[^>]+type="module"[^>]+src="([^"]+)"/g)) srcs.add(m[1]);
for (const m of html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g)) srcs.add(m[1]);

if (srcs.size === 0) {
  console.error("size: no module scripts found in dist/index.html");
  process.exit(1);
}

let total = 0;
for (const src of srcs) {
  const bytes = gzipSync(readFileSync(join(dist, String(src).replace(/^\//, "")))).length;
  total += bytes;
  console.log(`size: ${src} ${(bytes / 1024).toFixed(1)} KB gzip`);
}
const kb = total / 1024;
console.log(`size: initial JS ${kb.toFixed(1)} KB gzip (budget ${BUDGET_KB} KB)`);
if (kb > BUDGET_KB) {
  console.error(`size: over budget by ${(kb - BUDGET_KB).toFixed(1)} KB`);
  process.exit(1);
}
