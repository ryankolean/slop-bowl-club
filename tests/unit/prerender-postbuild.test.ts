// @vitest-environment node
// scripts/postbuild.d/10-prerender.mjs and 20-sitemap.mjs (T41; spec Goals 18, W13): 12 static
// archetype pages with recipe HTML, their own meta, OG image and Recipe JSON-LD; sitemap.xml and an
// absolute Sitemap line in robots.txt.
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ARCHETYPES, ingredientById } from "../../src/data/index.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import { encode } from "../../src/lib/codec.ts";
import { roundMacros } from "../../src/lib/macros.ts";

const dir = join(import.meta.dirname, "../../scripts/postbuild.d");
const PRERENDER = join(dir, "10-prerender.mjs");
const SITEMAP = join(dir, "20-sitemap.mjs");
const ORIGIN = "https://slop.example";
const ROBOTS = readFileSync(join(import.meta.dirname, "../../public/robots.txt"), "utf8");
const PAGE_SRC = readFileSync(join(import.meta.dirname, "../../src/pages/Archetype.tsx"), "utf8");

// The shape of the built index.html: the default tags the pages replace, an empty #root.
const INDEX = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Slop Bowl Club</title>
    <meta
      name="description"
      content="Build your slop bowl."
    />
    <meta name="robots" content="index" />
    <meta property="og:title" content="Slop Bowl Club" />
    <meta
      property="og:description"
      content="Build your slop bowl."
    />
    <meta property="og:image" content="/og-default.png" />
    <meta property="og:type" content="website" />
    <script type="module" crossorigin src="/assets/index-abc.js"></script>
    <link rel="stylesheet" crossorigin href="/assets/index-abc.css">
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

let dist: string;

function run(script: string, args: string[] = []) {
  const env: NodeJS.ProcessEnv = { ...process.env, VITE_SITE_ORIGIN: ORIGIN };
  return spawnSync(process.execPath, [script, "--dist", dist, ...args], { encoding: "utf8", env });
}

function page(slug: string): string {
  return readFileSync(join(dist, "bowls", `${slug}.html`), "utf8");
}

function meta(html: string, attr: "name" | "property", key: string): string[] {
  const re = new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`, "g");
  return [...html.matchAll(re)].map((m) => m[1] ?? "");
}

beforeEach(() => {
  dist = mkdtempSync(join(tmpdir(), "sbc-prerender-"));
  mkdirSync(join(dist, "assets"));
  writeFileSync(join(dist, "assets", "Archetype-x1Y_2.js"), "");
  writeFileSync(join(dist, "assets", "Archetype-z3.css"), "");
  writeFileSync(join(dist, "index.html"), INDEX);
  writeFileSync(join(dist, "robots.txt"), ROBOTS);
});
afterEach(() => {
  rmSync(dist, { recursive: true, force: true });
});

describe("prerender postbuild", { timeout: 60_000 }, () => {
  it("writes one page per archetype at bowls/<slug>.html", () => {
    const r = run(PRERENDER, ["--no-images"]);
    expect(r.status, r.stderr).toBe(0);
    const pages = readdirSync(join(dist, "bowls")).filter((f) => f.endsWith(".html"));
    expect(pages.sort()).toEqual(ARCHETYPES.map((a) => `${a.slug}.html`).sort());
    expect(pages).toHaveLength(12);
  });

  it("puts each recipe in the HTML: name, blurb, macros, grams, sauce and More bowls", () => {
    expect(run(PRERENDER, ["--no-images"]).status).toBe(0);
    for (const a of ARCHETYPES) {
      const html = page(a.slug);
      const d = deriveBowl(a.bowl);
      const m = roundMacros(d.macros);
      const root = /<div id="root">([\s\S]*)<\/div>\s*<\/body>/.exec(html)?.[1] ?? "";
      expect(root).toContain(`<h1>${a.name}</h1>`);
      expect(root).toContain(a.blurb.replaceAll("'", "&#39;"));
      expect(root).toContain(`${String(m.kcal)} kcal · ${String(m.protein)} g protein`);
      const first = a.bowl.base[0];
      expect(root).toContain(
        `<li>${ingredientById(first?.id ?? "")?.name ?? ""}: ${String(d.grams.base[0])} g</li>`,
      );
      expect(root).toContain(`<h3>${d.sauces[0]?.name ?? "missing"}</h3>`);
      expect(root).toContain(`href="/s/${encode(a.bowl)}"`);
      expect([...root.matchAll(/href="\/bowls\/([a-z-]+)"/g)]).toHaveLength(3);
    }
  });

  it("gives each page its own title, description, canonical URL and absolute OG image", () => {
    expect(run(PRERENDER, ["--no-images"]).status).toBe(0);
    for (const a of ARCHETYPES) {
      const html = page(a.slug);
      const url = `${ORIGIN}/bowls/${a.slug}`;
      expect([...html.matchAll(/<title>([^<]*)<\/title>/g)].map((m) => m[1])).toEqual([
        `${a.name} slop bowl recipe | Slop Bowl Club`,
      ]);
      expect(meta(html, "name", "description")).toHaveLength(1);
      expect(meta(html, "property", "og:title")).toHaveLength(1);
      expect(meta(html, "property", "og:image")).toEqual([`${url}/og.jpg`]);
      expect(meta(html, "property", "og:url")).toEqual([url]);
      expect(meta(html, "property", "og:type")).toEqual(["article"]);
      expect(meta(html, "name", "robots")).toEqual(["index"]);
      expect(html).toContain(`<link rel="canonical" href="${url}" />`);
      expect(html).not.toContain("/og-default.png");
      expect(html).toContain(
        '<link rel="modulepreload" crossorigin href="/assets/Archetype-x1Y_2.js">',
      );
      expect(html).toContain('<link rel="stylesheet" crossorigin href="/assets/Archetype-z3.css">');
    }
  });

  it("adds Recipe JSON-LD with ingredients and nutrition", () => {
    expect(run(PRERENDER, ["--no-images"]).status).toBe(0);
    for (const a of ARCHETYPES) {
      const json = /<script type="application\/ld\+json">([^<]*)<\/script>/.exec(page(a.slug))?.[1];
      const ld = JSON.parse(json ?? "null") as {
        "@type": string;
        image: string;
        recipeIngredient: string[];
        nutrition: { calories: string };
      };
      const m = roundMacros(deriveBowl(a.bowl).macros);
      expect(ld["@type"]).toBe("Recipe");
      expect(ld.image).toBe(`${ORIGIN}/bowls/${a.slug}/og.jpg`);
      expect(ld.recipeIngredient.length).toBeGreaterThan(4);
      expect(ld.nutrition.calories).toBe(`${String(m.kcal)} calories`);
    }
  });

  it("uses the same explainer words as the app's page", () => {
    expect(run(PRERENDER, ["--no-images"]).status).toBe(0);
    const pre = /<h2>How the slop bowl works<\/h2>\s*<p>([^<]*)<\/p>/.exec(page("taco"))?.[1];
    const app = /data-testid="archetype-explainer">([^<]*)<\/p>/.exec(PAGE_SRC)?.[1];
    const words = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
    expect(words(pre)).not.toBe("");
    expect(words(pre)).toBe(words(app));
  });

  it("fails loudly when index.html lost a tag it replaces", () => {
    writeFileSync(join(dist, "index.html"), INDEX.replace(/<title>[^<]*<\/title>/, ""));
    const r = run(PRERENDER, ["--no-images"]);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain("prerender");
  });

  it("renders each page's OG image as a JPEG next to it", { timeout: 120_000 }, () => {
    const r = run(PRERENDER);
    expect(r.status, r.stderr).toBe(0);
    for (const a of ARCHETYPES) {
      const jpg = readFileSync(join(dist, "bowls", a.slug, "og.jpg"));
      expect([...jpg.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
    }
  });
});

describe("sitemap postbuild", { timeout: 60_000 }, () => {
  it("lists the home page, the builder, About and the 12 archetype pages as absolute URLs", () => {
    expect(run(PRERENDER, ["--no-images"]).status).toBe(0);
    const r = run(SITEMAP);
    expect(r.status, r.stderr).toBe(0);
    const xml = readFileSync(join(dist, "sitemap.xml"), "utf8");
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual([
      `${ORIGIN}/`,
      `${ORIGIN}/build`,
      `${ORIGIN}/about`,
      ...ARCHETYPES.map((a) => `${ORIGIN}/bowls/${a.slug}`).sort(),
    ]);
    expect(xml).not.toContain("/s/");
  });

  it("names the sitemap in robots.txt with the site origin", () => {
    expect(ROBOTS).toMatch(/^Sitemap: \/sitemap\.xml$/m);
    expect(run(PRERENDER, ["--no-images"]).status).toBe(0);
    expect(run(SITEMAP).status).toBe(0);
    const robots = readFileSync(join(dist, "robots.txt"), "utf8");
    expect(robots).toMatch(/^User-agent: \*$/m);
    expect(robots).toMatch(new RegExp(`^Sitemap: ${ORIGIN}/sitemap\\.xml$`, "m"));
  });

  it("fails when no archetype pages were written", () => {
    const r = run(SITEMAP);
    expect(r.status).not.toBe(0);
    expect(existsSync(join(dist, "sitemap.xml"))).toBe(false);
  });
});
