// Rewrites the Art catalog in examples/index.html (between its catalog: markers) from the
// committed kits, so the guide shows exactly the art the site ships.
//
//   node docs/brand/tools/catalog.mjs
//
// Reads the catalog order from src/data and each src/art/kits/<id>/kit.json. Images are linked
// from src/art/kits, never copied, so the page stays in step with the kits. An id with no kit
// shows as a placeholder.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../../..");
const PAGE = path.join(HERE, "../examples/index.html");
const KITS = path.join(ROOT, "src/art/kits");
const FROM_PAGE = "../../../src/art/kits";
const { INGREDIENTS, SAUCE_COMPONENTS } = await import(path.join(ROOT, "src/data/index.ts"));

const SHARED = [
  { id: "bowl", name: "Bowl, empty" },
];
const GROUPS = [
  { title: "Bases", note: "the food surface, and the card hero", items: INGREDIENTS.filter((i) => i.step === "base") },
  { title: "Proteins", note: "portion, and the card hero", items: INGREDIENTS.filter((i) => i.step === "protein") },
  { title: "Veggies", note: "portion, and the card hero", items: INGREDIENTS.filter((i) => i.step === "veg") },
  { title: "Sauce components", note: "station chip", items: SAUCE_COMPONENTS },
  { title: "Shared", note: "the bowl every build sits in", items: SHARED },
];

// Where the style block starts: with the camera since guide 2.0, with the drawing style before it.
const STYLE_STARTS = [" Three-quarter view from slightly above", " Classic hand-drawn anime food illustration"];
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function figure(item) {
  const dir = path.join(KITS, item.id);
  const kitFile = path.join(dir, "kit.json");
  if (!fs.existsSync(kitFile)) {
    return `<figure class="art-fig frame-card cat-missing"><div class="art-imgs"><span>placeholder</span></div><figcaption><b>${esc(item.name)}</b><span>${esc(item.id)} · no kit yet, reroll pending</span></figcaption></figure>`;
  }
  const kit = JSON.parse(fs.readFileSync(kitFile, "utf8"));
  const imgs = ["base", "portion", "hero"]
    .filter((f) => fs.existsSync(path.join(dir, `${f}@1x.webp`)))
    .map((f) => `<img src="${FROM_PAGE}/${item.id}/${f}@1x.webp" alt="" loading="lazy" title="${f}">`)
    .join("");
  const g = kit.generation ?? {};
  const framing = STYLE_STARTS.reduce((text, start) => text.split(start)[0], g.prompt ?? "");
  const meta = [item.id, g.seed != null ? `seed ${g.seed}` : null, g.width ? `${g.width} px` : null, g.date ?? null]
    .filter(Boolean)
    .join(" · ");
  const prompt = framing ? `<details><summary>Framing</summary><p>${esc(framing)}</p></details>` : "";
  const cls = imgs.split("<img").length > 2 ? "art-imgs pair" : "art-imgs";
  return `<figure class="art-fig frame-card"><div class="${cls}">${imgs}</div><figcaption><b>${esc(item.name)}</b><span>${esc(meta)}</span>${prompt}</figcaption></figure>`;
}

let shipped = 0;
let missing = 0;
const sections = GROUPS.map((group) => {
  const figs = group.items.map((item) => {
    const has = fs.existsSync(path.join(KITS, item.id, "kit.json"));
    if (has) shipped++;
    else missing++;
    return figure(item);
  });
  return `<h3>${esc(group.title)} <span class="muted">(${group.items.length}: ${esc(group.note)})</span></h3>\n<div class="art-grid">${figs.join("")}</div>`;
});

const intro = `<p class="muted">Every kit the site ships, ${shipped} of ${shipped + missing}${missing ? `; ${missing} still on placeholders` : ""}. Images load from <code>src/art/kits/</code>; each framing is what was asked for; a fixed style block follows it (the guide, section 7, Prompt template). Kits dated before 2026-12-22 were painted with older words, then tilted by the pipeline. Rebuild with <code>node docs/brand/tools/catalog.mjs</code> after any kit changes.</p>`;
const block = `<!--catalog:gallery-->${intro}\n${sections.join("\n")}<!--/catalog:gallery-->`;

const html = fs.readFileSync(PAGE, "utf8");
const re = /<!--catalog:gallery-->[\s\S]*?<!--\/catalog:gallery-->/;
if (!re.test(html)) throw new Error("examples/index.html has no catalog:gallery markers");
fs.writeFileSync(PAGE, html.replace(re, block));
console.log(`catalog: ${shipped} kits, ${missing} placeholders`);
