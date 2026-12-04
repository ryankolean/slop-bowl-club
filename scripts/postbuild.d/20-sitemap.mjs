// @ts-check
// sitemap.xml (spec: Goals 18; Security and abuse, "archetype pages are the indexable content"):
// the home page, the builder, About and every archetype page that 10-prerender wrote, as absolute
// URLs on the build's SITE_ORIGIN. It also makes the Sitemap line of robots.txt absolute, since
// the file in public/ cannot know the origin. Shared links (/s/) are noindex and never listed.
// A preview build (SBC_NOINDEX=1, set only by preview.yml) must stay out of search indexes
// (SUMMIT-535): robots.txt disallows everything and names no sitemap, and _headers marks every
// static response noindex. Static assets never run the Worker, so a Worker header would miss them.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    dist: { type: "string", default: fileURLToPath(new URL("../../dist/", import.meta.url)) },
  },
});
const dist = String(values.dist);

/** The site origin the build used; the same rule as 10-prerender.mjs. */
const rawOrigin = process.env["VITE_SITE_ORIGIN"] ?? "http://localhost:8787";
if (!/^https?:\/\/[^/\s]+\/?$/.test(rawOrigin)) {
  console.error(`sitemap: VITE_SITE_ORIGIN must be an http(s) origin, got "${rawOrigin}"`);
  process.exit(1);
}
const origin = rawOrigin.replace(/\/$/, "");
const SLUG = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.html$/;
const STATIC = ["/", "/build", "/about"];

/** @param {string} s */
function esc(s) {
  return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

let slugs = /** @type {string[]} */ ([]);
try {
  slugs = readdirSync(join(dist, "bowls"))
    .map((f) => SLUG.exec(f)?.[1])
    .filter((s) => s !== undefined)
    .sort();
} catch {
  // No bowls folder: reported below.
}
if (slugs.length === 0) {
  console.error("sitemap: no archetype pages in dist/bowls (did 10-prerender run?)");
  process.exit(1);
}

const urls = [...STATIC, ...slugs.map((s) => `/bowls/${s}`)];
const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map((u) => `  <url><loc>${esc(origin + u)}</loc></url>`),
  "</urlset>",
  "",
].join("\n");
writeFileSync(join(dist, "sitemap.xml"), xml);

const robotsPath = join(dist, "robots.txt");
if (process.env["SBC_NOINDEX"] === "1") {
  writeFileSync(robotsPath, "User-agent: *\nDisallow: /\n");
  const headersPath = join(dist, "_headers");
  const NOINDEX_RULE = "/*\n  X-Robots-Tag: noindex\n";
  let headers = "";
  try {
    headers = readFileSync(headersPath, "utf8");
  } catch {
    // No _headers in public/: the noindex rule is the whole file.
  }
  if (headers !== NOINDEX_RULE && !headers.endsWith(`\n${NOINDEX_RULE}`)) {
    const sep = headers === "" || headers.endsWith("\n") ? "" : "\n";
    writeFileSync(headersPath, `${headers}${sep}${NOINDEX_RULE}`);
  }
  console.log("sitemap: preview build, robots.txt disallows all and _headers adds noindex");
  process.exit(0);
}

let robots;
try {
  robots = readFileSync(robotsPath, "utf8");
} catch {
  console.error("sitemap: dist/robots.txt is missing (public/robots.txt names the sitemap)");
  process.exit(1);
}
const SITEMAP_LINE = /^Sitemap:.*$/m;
if (!SITEMAP_LINE.test(robots)) {
  console.error("sitemap: robots.txt has no Sitemap line");
  process.exit(1);
}
writeFileSync(robotsPath, robots.replace(SITEMAP_LINE, `Sitemap: ${origin}/sitemap.xml`));
console.log(`sitemap: wrote ${String(urls.length)} URLs`);
