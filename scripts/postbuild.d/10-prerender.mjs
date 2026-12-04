// @ts-check
// The 12 archetype pages as static HTML (spec: Goals 18; W13; T41). For each house bowl this writes
// dist/bowls/<slug>.html, the built index.html with the bowl's title, description, canonical URL,
// OG tags and Recipe JSON-LD, and the recipe itself inside #root, so search and link previews see
// real content without running the app. The app's own page (src/pages/Archetype.tsx) replaces that
// markup once it loads. It also writes the page's link preview, dist/bowls/<slug>/og.jpg.
//
// `<slug>.html` rather than `<slug>/index.html`: under the assets binding's auto-trailing-slash
// handling a `<slug>.html` file is served at `/bowls/<slug>` itself, the URL the landing links to,
// while a folder index would redirect that URL to `/bowls/<slug>/`.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { runnerImport } from "vite";
import { loadRenders } from "../render/load.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

const { values } = parseArgs({
  options: {
    dist: { type: "string", default: fileURLToPath(new URL("../../dist/", import.meta.url)) },
    // Tests skip the JPEG renders, which take most of the run.
    "no-images": { type: "boolean", default: false },
  },
});
const dist = String(values.dist);

/**
 * The site origin the build used. Unset means a local or CI build, which vite.config.ts serves on
 * the same local default. Set but empty or malformed (a missing repo variable in a deploy job)
 * fails the build rather than shipping canonical URLs that point nowhere.
 */
const rawOrigin = process.env["VITE_SITE_ORIGIN"] ?? "http://localhost:8787";
if (!/^https?:\/\/[^/\s]+\/?$/.test(rawOrigin)) {
  console.error(`prerender: VITE_SITE_ORIGIN must be an http(s) origin, got "${rawOrigin}"`);
  process.exit(1);
}
const origin = rawOrigin.replace(/\/$/, "");

/** Same words as the explainer in src/pages/Archetype.tsx; prerender-postbuild.test.ts keeps them equal. */
const EXPLAINER =
  "A slop bowl is everything good in one bowl: a base, a protein, a few veggies and a sauce you mix yourself. The grams are for one regular bowl. Tap Build this bowl to watch it land, then swap anything you like.";
const MORE = 3;
const DIET_LABEL = { vegan: "Vegan", vegetarian: "Vegetarian", omni: "Omni" };
const STEPS = /** @type {const} */ (["base", "protein", "veg"]);

/**
 * Loads a pure TypeScript module of the app through Vite, as ../render/load.mjs does.
 * @template T @param {string} path @returns {Promise<T>}
 */
async function load(path) {
  const { module } = await runnerImport(join(ROOT, path), {
    root: ROOT,
    configFile: false,
    logLevel: "error",
  });
  return /** @type {T} */ (module);
}

/** @type {typeof import("../../src/data/index.ts")} */
const data = await load("src/data/index.ts");
/** @type {typeof import("../../src/lib/derive.ts")} */
const { deriveBowl } = await load("src/lib/derive.ts");
/** @type {typeof import("../../src/lib/fractions.ts")} */
const { sauceRecipe } = await load("src/lib/fractions.ts");
/** @type {typeof import("../../src/lib/macros.ts")} */
const { roundMacros } = await load("src/lib/macros.ts");
/** @type {typeof import("../../src/lib/codec.ts")} */
const { encode } = await load("src/lib/codec.ts");
/** @type {typeof import("../../src/components/AllergenTags/allergens.ts")} */
const { ALLERGEN_INFO, NO_ALLERGENS } = await load("src/components/AllergenTags/allergens.ts");

/** @param {string} s */
function esc(s) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** @typedef {import("../../src/contracts/domain.ts").Archetype} Archetype */

/** Everything the page says about one bowl, as plain values. @param {Archetype} a */
function recipeOf(a) {
  const derived = deriveBowl(a.bowl);
  const m = roundMacros(derived.macros);
  const ingredients = STEPS.flatMap((step) =>
    a.bowl[step].map((pick, i) => ({
      name: data.ingredientById(pick.id)?.name ?? pick.id,
      grams: derived.grams[step][i] ?? 0,
    })),
  );
  const sauces = a.bowl.sauces.map((sauce, i) => ({
    name: derived.sauces[i]?.name ?? "",
    lines: sauceRecipe(sauce).map((l) => ({ name: l.name, display: l.display })),
  }));
  const at = data.ARCHETYPES.findIndex((x) => x.slug === a.slug);
  const more = Array.from(
    { length: MORE },
    (_, i) => data.ARCHETYPES[(at + 1 + i) % data.ARCHETYPES.length],
  ).filter((x) => x !== undefined);
  return {
    macros: m,
    diet: DIET_LABEL[derived.diet],
    allergens: derived.allergens.map((x) => ALLERGEN_INFO[x].label),
    ingredients,
    sauces,
    more,
    code: encode(a.bowl),
  };
}

/** @param {Archetype} a */
function titleOf(a) {
  return `${a.name} slop bowl recipe | Slop Bowl Club`;
}

/** @param {Archetype} a @param {ReturnType<typeof recipeOf>} r */
function descriptionOf(a, r) {
  return `${a.blurb} About ${String(r.macros.kcal)} kcal and ${String(r.macros.protein)} g protein.`;
}

/** @param {Archetype} a @param {ReturnType<typeof recipeOf>} r */
function body(a, r) {
  const m = r.macros;
  const allergens = r.allergens.length > 0 ? r.allergens.join(", ") : NO_ALLERGENS.label;
  const li = (/** @type {string} */ name, /** @type {string} */ qty) =>
    `<li>${esc(name)}: ${esc(qty)}</li>`;
  return [
    `<article class="sbc-pre" data-prerendered="${esc(a.slug)}">`,
    `<p>Slop bowl recipe</p>`,
    `<h1>${esc(a.name)}</h1>`,
    `<p>${esc(a.blurb)}</p>`,
    `<p><a class="sbc-pre-build" href="/s/${esc(r.code)}" rel="nofollow">Build this bowl</a></p>`,
    `<p>${String(m.kcal)} kcal · ${String(m.protein)} g protein · ${String(m.carbs)} g carbs · ${String(m.fat)} g fat (1 bowl, approximate)</p>`,
    `<p>${esc(r.diet)}. Allergens: ${esc(allergens)}</p>`,
    `<h2>Ingredients</h2>`,
    `<ul>${r.ingredients.map((x) => li(x.name, `${String(x.grams)} g`)).join("")}</ul>`,
    `<h2>Sauce</h2>`,
    ...r.sauces.map(
      (s) =>
        `<h3>${esc(s.name)}</h3><ul>${s.lines.map((l) => li(l.name, l.display)).join("")}</ul>`,
    ),
    `<h2>How the slop bowl works</h2>`,
    `<p>${esc(EXPLAINER)}</p>`,
    `<h2>More bowls</h2>`,
    `<ul>${r.more.map((x) => `<li><a href="/bowls/${esc(x.slug)}">${esc(x.name)}</a></li>`).join("")}</ul>`,
    `</article>`,
  ].join("\n");
}

// Plain reading styles for the moment before the app takes over; the tokens come from the app's
// own stylesheet, which every page links.
const STYLE = `<style>.sbc-pre{max-width:calc(var(--s-6) * 20);margin:0 auto;padding:var(--s-5) var(--gutter);font-family:var(--f-body);color:var(--c-ink);line-height:1.4;overflow-wrap:anywhere}.sbc-pre h1{font-family:var(--f-display);font-size:var(--t-6);line-height:1.1}.sbc-pre-build{color:var(--c-accent);font-weight:700}</style>`;

/** @param {Archetype} a @param {ReturnType<typeof recipeOf>} r */
function jsonLd(a, r) {
  const url = `${origin}/bowls/${a.slug}`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "Recipe",
    name: `${a.name} slop bowl`,
    description: a.blurb,
    image: `${url}/og.jpg`,
    url,
    recipeCategory: "Bowl",
    recipeYield: "1 bowl",
    keywords: "slop bowl, slop bowl recipe, protein bowl",
    recipeIngredient: [
      ...r.ingredients.map((x) => `${String(x.grams)} g ${x.name}`),
      ...r.sauces.flatMap((s) => s.lines.map((l) => `${l.display} ${l.name}`)),
    ],
    recipeInstructions: [
      {
        "@type": "HowToStep",
        text: `Put the ${(r.ingredients[0]?.name ?? "base").toLowerCase()} in the bowl.`,
      },
      { "@type": "HowToStep", text: "Add the protein and the veggies on top." },
      ...r.sauces.map((s) => ({
        "@type": "HowToStep",
        text: `Mix the ${s.name.toLowerCase()} and spoon it over.`,
      })),
    ],
    nutrition: {
      "@type": "NutritionInformation",
      calories: `${String(r.macros.kcal)} calories`,
      proteinContent: `${String(r.macros.protein)} g`,
      carbohydrateContent: `${String(r.macros.carbs)} g`,
      fatContent: `${String(r.macros.fat)} g`,
      fiberContent: `${String(r.macros.fiber)} g`,
    },
  };
  // `<` escaped so no string in the data can close the script element.
  return `<script type="application/ld+json">${JSON.stringify(ld).replaceAll("<", "\\u003c")}</script>`;
}

// The tags index.html ships with defaults; each page replaces them with its own.
const REPLACED = [
  /<title>[^<]*<\/title>/,
  /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
  /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
  /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
  /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/,
  /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/,
];

/**
 * The lazy page chunk for /bowls and every chunk it imports, preloaded, so the app's page is ready
 * soon after the shell replaces the static markup instead of waiting on a chain of imports.
 */
function chunkLinks() {
  const assets = join(dist, "assets");
  const files = existsSync(assets) ? readdirSync(assets) : [];
  const entry = files.find((f) => /^Archetype-[\w-]+\.js$/.test(f));
  const css = files.find((f) => /^Archetype-[\w-]+\.css$/.test(f));
  // Only a speed-up, so a renamed chunk warns rather than failing the build.
  if (!entry) console.warn("prerender: no Archetype chunk in dist/assets, pages load it on demand");
  const index = /<script type="module"[^>]*src="\/assets\/([^"]+)"/.exec(template)?.[1];
  const already = new Set(
    [...template.matchAll(/href="\/assets\/([^"]+\.js)"/g)].map((m) => m[1] ?? ""),
  );
  if (index) already.add(index);
  /** @type {string[]} */
  const js = [];
  const queue = entry ? [entry] : [];
  while (queue.length > 0) {
    const file = /** @type {string} */ (queue.shift());
    if (js.includes(file) || already.has(file) || !files.includes(file)) continue;
    js.push(file);
    // Static imports between chunks are relative: `from"./x-hash.js"` or `import"./x-hash.js"`.
    const code = readFileSync(join(assets, file), "utf8");
    for (const m of code.matchAll(/(?:from|import)\s*"\.\/([\w-]+\.js)"/g)) queue.push(m[1] ?? "");
  }
  return [
    ...js.map((f) => `<link rel="modulepreload" crossorigin href="/assets/${f}">`),
    css ? `<link rel="stylesheet" crossorigin href="/assets/${css}">` : "",
  ].join("");
}

/** @param {string} template @param {Archetype} a */
function pageHtml(template, a) {
  const r = recipeOf(a);
  const url = `${origin}/bowls/${a.slug}`;
  const title = esc(titleOf(a));
  const description = esc(descriptionOf(a, r));
  let html = template;
  for (const re of REPLACED) {
    if (!re.test(html)) throw new Error(`prerender: index.html has no ${re.source}`);
    html = html.replace(re, "");
  }
  const head = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(`${url}/og.jpg`)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    jsonLd(a, r),
    chunks,
    STYLE,
  ].join("\n    ");
  const root = '<div id="root"></div>';
  if (!html.includes(root) || !html.includes("</head>")) {
    throw new Error("prerender: index.html has no empty #root or </head>");
  }
  return (
    html
      .replace(/\n[ \t]*(?=\n)/g, "")
      // Function replacements, so a `$&` or `$'` in recipe text is never read as a pattern.
      .replace(/[ \t]*<\/head>/, () => `    ${head}\n  </head>`)
      .replace(root, () => `<div id="root">${body(a, r)}</div>`)
  );
}

const template = readFileSync(join(dist, "index.html"), "utf8");
const chunks = chunkLinks();
const renderOgImage = values["no-images"] ? null : (await loadRenders()).renderOgImage;
mkdirSync(join(dist, "bowls"), { recursive: true });
for (const a of data.ARCHETYPES) {
  writeFileSync(join(dist, "bowls", `${a.slug}.html`), pageHtml(template, a));
  if (renderOgImage) {
    mkdirSync(join(dist, "bowls", a.slug), { recursive: true });
    writeFileSync(
      join(dist, "bowls", a.slug, "og.jpg"),
      await renderOgImage(a.bowl, { title: a.name }),
    );
  }
}
console.log(
  `prerender: wrote ${String(data.ARCHETYPES.length)} archetype pages${renderOgImage ? " and OG images" : ""}`,
);
