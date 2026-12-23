// Finishes docs/brand/brand-hub/index.html in the drawn look.
//
//   summit-components brand-hub docs/brand --out <dir>      # generic page from site/brand.json and brand-hub.json
//   node docs/brand/tools/hub.mjs <dir>/index.html
//
// The generator (a separate project, not a dependency here) knows nothing of this brand's frames,
// bowl or type scale. This swaps those parts in, each read from its own source so the hub cannot
// drift: tokens and frames from src/styles, components from the examples page, the type scale, text
// pairs and motion table from brand-guidelines.md, pictures from examples/art. The page it writes
// is one file; only the web font is fetched. Any part it cannot find stops it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BRAND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = path.resolve(BRAND, "../..");
const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
if (!process.argv[2]) throw new Error("usage: node docs/brand/tools/hub.mjs <generated index.html>");

let page = fs.readFileSync(process.argv[2], "utf8");
const guide = read(BRAND, "brand-guidelines.md");
const examples = read(BRAND, "examples/index.html");
const tokens = read(ROOT, "src/styles/tokens.css");

const need = (value, what) => {
  if (!value) throw new Error(`hub.mjs: cannot find ${what}`);
  return value;
};
function swap(from, to, what) {
  const parts = page.split(from);
  if (parts.length !== 2) throw new Error(`hub.mjs: expected one ${what}, found ${parts.length - 1}`);
  page = parts.join(to);
}
const section = (id) => need(page.match(new RegExp(`<section class="hub-section" id="${id}"[\\s\\S]*?</section>`)), `section ${id}`)[0];
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const md = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");
const picture = (name) => `data:image/webp;base64,${fs.readFileSync(path.join(BRAND, "examples/art", `${name}.webp`)).toString("base64")}`;
const token = (name) => need(tokens.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`)), name)[1];
/** Rows of the guide's table that starts with this header row, as arrays of cells. */
function table(header) {
  const at = guide.indexOf(header);
  need(at >= 0, `the guide's table "${header}"`);
  const rows = [];
  for (const line of guide.slice(at).split("\n").slice(2)) {
    if (!line.startsWith("|")) break;
    rows.push(line.split("|").slice(1, -1).map((c) => c.trim()));
  }
  return rows;
}

/* Tokens, and the drawn frames as data URIs. */
const root = need(tokens.match(/:root \{[\s\S]*?\n\}/), "the :root block in tokens.css")[0];
const FRAMES = /^(card-rest|card-selected|pill-rest|pill-primary|pill-ink|sheet-rest|circle-rest|circle-selected|track-rest|fill-rest)-/;
const frames = read(ROOT, "src/styles/frames.css")
  .replace(/^\s*--[\w-]+: url\("\.\/frames\/([\w-]+)\.svg"\);\n/gm, (line, file) =>
    FRAMES.test(file) ? line.replace(/url\(.*\)/, `url("data:image/svg+xml;base64,${Buffer.from(read(ROOT, `src/styles/frames/${file}.svg`)).toString("base64")}")`) : "",
  );
const components = [...examples.matchAll(/\/\*hub\*\/([\s\S]*?)\/\*end hub\*\//g)].map((m) => m[1]).join("");
need(components, "the /*hub*/ styles in the examples page");
const symbols = need(examples.match(/<svg width="0"[\s\S]*?<\/svg>(?=\s*<div class="wrap">)/), "the icon symbols in the examples page")[0];

const css = `
${root}
${frames}${components}
/* The hub itself in the drawn look. */
body{--hub-line:var(--c-card-shade);--hub-surface:var(--c-card)}
h1,h2{font-weight:900;letter-spacing:-.01em}
h3{font-weight:800}
.hub-hero{background:var(--c-surface);color:var(--c-ink);padding-block:clamp(1.5rem,5vw,3rem)}
.hub-hero-inner{max-width:calc(72rem - 2*clamp(1rem,5vw,3rem));grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center}
.hub-hero-text{display:grid;gap:1rem}
.hub-hero-text .wordmark{height:44px;width:auto;justify-self:start}
.hub-hero .hub-tagline{opacity:1;color:var(--c-ink-2)}
.hub-meta{opacity:1;color:var(--c-ink-2)}
.hub-hero-bowl{display:block;width:100%;max-width:30rem;margin:-6% auto -2%}
.hub-card,.hub-example{border:2px solid var(--c-line);border-radius:12px;background:var(--c-card) padding-box;border-image:var(--frame-card) 22 fill/22px/2px;overflow:visible}
.hub-chip{margin:8px 8px 0;border-radius:8px}
.hub-logo-stage{margin:8px 8px 0;border-radius:8px}
.hub-btn{border:2px solid var(--c-line);border-radius:999px;border-image:var(--frame-pill-primary) 24 fill/24px/2px;font-weight:700;min-height:44px;display:inline-flex;align-items:center}
.hub-btn-outline{color:var(--c-ink);border-color:var(--c-line);background:var(--c-card) padding-box;border-image-source:var(--frame-pill)}
.hub-do,.hub-dont{border:0;padding-left:0}
.hub-do strong,.hub-dont strong{letter-spacing:0;text-transform:none;font-weight:800;color:var(--c-ink)}
.hub-dont strong{color:var(--c-danger)}
.hub-eyebrow{letter-spacing:0;text-transform:none;font-weight:700}
.hub-rules-dont h3{color:var(--c-danger)}
.hub-pics{display:grid;gap:1rem;grid-template-columns:repeat(auto-fill,minmax(min(100%,9rem),1fr));margin:1.5rem 0 0}
.hub-pics figure{margin:0;text-align:center;font-size:13px;color:var(--c-ink-2)}
.hub-pics img{display:block;width:100%;aspect-ratio:4/3;object-fit:contain}
.hub-sauce{display:grid;gap:1rem 2rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr));align-items:center;margin-top:2.5rem}
.hub-sauce img{display:block;width:100%;max-width:22rem;margin:-6% auto 0}
@media (min-width:40.01rem){.hub-scale-label{flex-basis:9rem}}
.hub-table{width:100%;border-collapse:collapse;font-size:.9rem}
.hub-table th,.hub-table td{text-align:left;vertical-align:top;padding:.6rem 1rem .6rem 0;border-bottom:1px solid var(--hub-line)}
.hub-table th{font-weight:800;min-width:7rem}
.hub-parts{display:grid;gap:2rem 2.5rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,21rem),1fr))}
.hub-parts h3{margin-bottom:.75rem}
.hub-parts .row{display:flex;flex-wrap:wrap;gap:14px;align-items:center}
.hub-tester label:has(output){display:block}
.hub-tester label:has(select){display:none}
.hub-tester-out{font-weight:900}
.hub-pair-sample,.hub-checker-large{font-weight:800}
.hub-swatch .nb{white-space:nowrap}
.hub-values code{white-space:nowrap}
.hub-parts .frame-sheet{padding:14px 16px;font-size:13px}
@media (max-width:48rem){.hub-hero-inner{grid-template-columns:minmax(0,1fr)}.hub-hero-bowl{max-width:20rem}.hub-table td:last-child{padding-right:0}}
</style>`;
swap("</style>", css, "stylesheet end");
page = page.replaceAll("color:#000000", "color:var(--c-ink)");
swap("<body>", `<body>\n${symbols}`, "body tag");

/* Weights the brand uses; the generated link only asks for the display ones. */
page = page.replace(/family=M\+PLUS\+Rounded\+1c:wght@[\d;]+/, "family=M+PLUS+Rounded+1c:wght@400;500;700;800;900");

/* Hero: the plain page and the bowl. */
const hero = need(page.match(/<header class="hub-hero">[\s\S]*?<\/header>/), "the hero")[0];
const tagline = need(hero.match(/<p class="hub-tagline">.*?<\/p>/), "the tagline")[0];
const version = need(hero.match(/<p class="hub-meta">Version .*?<\/p>/), "the version")[0];
const wordmark = `data:image/svg+xml;base64,${Buffer.from(read(BRAND, "assets/logos/logo-horizontal.svg")).toString("base64")}`;
swap(hero, `<header class="hub-hero">
<div class="hub-hero-inner">
<div class="hub-hero-text"><img class="wordmark" src="${wordmark}" alt="Slop Bowl Club">
<h1>Brand hub</h1>
${tagline}
${version}</div>
<img class="hub-hero-bowl" src="${picture("bowl-hot-honey")}" alt="A deep bowl of rice with chicken thigh, broccoli, pickled red onion and hot honey, seen from slightly above">
</div>
</header>`, "hero");

/* Color: the drawn frames' four tokens, and only the text pairs the guide lists. */
const DRAWN = [["--c-line", "Line"], ["--c-card-shade", "Card shade"], ["--c-accent-shade", "Accent shade"], ["--c-selected", "Selected"]];
const role = (name) => need(guide.match(new RegExp(`\\| \`${name}\` \\|.*\\| ([^|]+) \\|\\n`)), `${name} in the guide`)[1];
const swatches = DRAWN.map(([name, label]) => {
  const hex = token(name);
  const dark = name === "--c-line" || name === "--c-accent-shade";
  return `<article class="hub-card hub-swatch">
<div class="hub-chip" style="background:${hex};color:var(${dark ? "--c-accent-ink" : "--c-ink"})"><span>${label}</span></div>
<div class="hub-swatch-body"><p>${md(role(name))}. C8 token ${name}.</p>
<ul class="hub-values"><li><button type="button" class="hub-copy" data-copy="${hex.toUpperCase()}" aria-label="Copy ${label} HEX ${hex.toUpperCase()}"><span>HEX</span><code>${hex.toUpperCase()}</code></button></li></ul></div>
</article>`;
}).join("");
const color = section("color");
const names = {};
const pairs = table("| Foreground | Background | Ratio | AA normal |").flatMap(([fg, bg, ratio, pass]) => {
  const [a, b] = [fg, bg].map((cell) => {
    const name = cell.replace(/\s*[`(].*$/, "");
    const hex = cell.match(/#[0-9a-f]{6}/)?.[0];
    if (hex) names[name] = hex;
    return [name, need(names[name], `the color of "${cell}"`)];
  });
  if (pass !== "pass") return []; // a ring or a tick, not text
  return `<li class="hub-pair" style="background:${b[1]};color:${a[1]}"><span class="hub-pair-sample">Aa</span><span>${a[0]} on ${b[0]}</span><span class="hub-badge">${ratio}:1</span></li>`;
});
swap(color, color
  .replace(/<\/article><\/div>\s*<h3 class="hub-sub">Text pairings that pass<\/h3>\s*<ul class="hub-pairs">[\s\S]*?<\/ul>/, () => `</article></div>
<h3 class="hub-sub">Drawn frames</h3>
<div class="hub-grid">${swatches}</div>
<h3 class="hub-sub">Text pairs</h3>
<p class="hub-muted">These are all of them. A pair that passes the checker below is still not a brand pair unless it is here.</p>
<ul class="hub-pairs">${pairs.join("")}</ul>`), "color section");
need(page.includes("Drawn frames</h3>"), "the color pairs");

page = page.replace(/C8 token (--[\w-]+\w)/g, 'C8 token <span class="nb">$1</span>');

/* No text sits on yolk or scallion, so those two swatches carry their name below. */
for (const [hex, name] of [["#e8a33d", "Yolk"], ["#4f7d3a", "Leaf"]]) {
  const chip = need(page.match(new RegExp(`<div class="hub-chip" style="background:${hex}[^>]*>.*?</div>\\s*<div class="hub-swatch-body">`)), `the ${name} swatch`)[0];
  swap(chip, `<div class="hub-chip" style="background:${hex}"></div>\n<div class="hub-swatch-body"><h3>${name}</h3>`, `${name} swatch`);
}

/* Type: one family, and the guide's scale. */
const type = section("type");
const weights = table("| Use | Weight |").map(([use, w]) => `<li style="font-weight:${w.slice(0, 3)}">${w}: ${use}</li>`).join("");
const scale = table("| Token | Size | Use | Weight | Line height |")
  .map(([name, size, use, weight, line]) => `<li><span class="hub-scale-label">${md(name)} ${size} px</span><span class="hub-scale-sample" style="font-size:${size}px;font-weight:${weight.slice(0, 3)};line-height:${parseFloat(line)}">${use}</span></li>`)
  .join("");
swap(type, type
  .replace(/<p>Two families.*?<\/p>/, "<p>One family for everything. Hierarchy comes from weight and size only.</p>")
  .replace(/<div class="hub-grid hub-grid-2">[\s\S]*?<\/article><\/div>/, `<article class="hub-card hub-font"><p class="hub-font-aa" style="font-weight:900">Aa</p><div><h3>M PLUS Rounded 1c</h3><ul class="hub-weights">${weights}</ul></div></article>`)
  .replace(/<ol class="hub-scale">[\s\S]*?<\/ol>/, `<ol class="hub-scale">${scale}</ol>`), "type section");
need(!/Built to be read|Two families/.test(section("type")), "the type parts to replace");

/* In use: the site's drawn components. */
const icon = (id) => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
const card = (art, name, line, selected) => `<div class="card frame-card${selected ? " sel" : ""}"><img src="${picture(art)}" alt="">${selected ? `<span class="check frame-circle">${icon("check")}</span>` : ""}<div><span class="nm">${name}</span><span class="mac">${line}</span></div></div>`;
const tag = (id, name) => `<span class="tag frame-pill" style="--b:var(--c-allergen-${id})">${icon(id)}${name}</span>`;
const spoons = [1, 1, 1, 1, 0].map((on) => `<svg width="24" height="29" style="fill:var(${on ? "--c-accent" : "--c-surface"})"><use href="#i-spoon"/></svg>`).join("");
swap(section("components"), `<section class="hub-section" id="components" aria-labelledby="components-title">
<header class="hub-section-head"><h2 id="components-title">In use</h2><p>Every component is drawn: an ink outline with a slight wobble, a flat fill and one hard-edged shade at the lower right. The page behind them is plain cream.</p></header>
<div class="hub-parts">
<div><h3>Buttons</h3><div class="row"><span class="btn btn-p frame-pill">Build your bowl</span><span class="btn frame-pill">Surprise me</span></div><p class="hub-muted" style="margin-top:.75rem">One primary per screen.</p></div>
<div><h3>Ingredient cards</h3><div class="row">${card("hero-chicken-thigh", "Chicken thigh", "160 g · 286 kcal · P40", true)}${card("hero-tofu", "Tofu", "160 g · 230 kcal · P28", false)}</div><p class="hub-muted" style="margin-top:.75rem">Selected: gochujang outline, pale warm fill, drawn check. Never a gochujang fill.</p></div>
<div><h3>Tags and icons</h3><div class="row">${tag("peanut", "Peanut")}${tag("soy", "Soy")}${tag("sesame", "Sesame")}</div><p class="hub-muted" style="margin-top:.75rem">Pen-drawn vector icons. The allergen color is a dot or a left border, never a fill.</p></div>
<div><h3>Toast and spoons</h3><div class="row"><span class="toast frame-pill">Bowl's full, chef.</span><span role="img" aria-label="4 of 5 spoons">${spoons}</span></div></div>
<div><h3>Protein meter</h3><div class="bar" role="img" aria-label="35 of 50 grams of protein"><div class="track frame-track"><div class="fill frame-fill" style="transform:translateX(-30%)"></div></div><span class="tick" style="left:40%;background:var(--c-card)"></span><span class="tick" style="left:60%;background:var(--c-card)"></span><span class="tick" style="left:80%"></span></div></div>
<div><h3>Sheet</h3><div class="frame-sheet"><b>Recipe</b> · rice noodles 150 g · tofu 160 g · red cabbage 40 g · carrot 40 g · cucumber 40 g</div></div>
</div>
</section>`, "components section");

/* Imagery: the art, the sauce notice; then motion. */
const imagery = section("imagery");
const pics = [["hero-rice-jasmine", "Base hero"], ["chicken-thigh", "Chunk"], ["eggs", "Slice"], ["cabbage-red", "Shred"], ["beans-black", "Round"], ["broccoli", "Floret"]];
const MOVES = ["Base (grain): fill", "Chunk: chopsticks place", "Slice: slide in", "Shred: nest drop", "Round: pour and settle", "Floret: pop", "Contact ticks", "Reflow", "Sauce", "Reveal", "Steam", "Reduced motion"];
const durations = table("| Element | Motion | Duration and easing | Source |");
const moves = MOVES.map((name) => {
  const row = need(durations.find((r) => r[0] === name), `"${name}" in the guide's durations`);
  return `<tr><th scope="row">${esc(row[0])}</th><td>${md(row[1])}<br><span class="hub-muted">${md(row[2])}</span></td></tr>`;
}).join("");
swap(imagery, `${imagery.replace(/<\/section>$/, () => `<div class="hub-pics">${pics.map(([art, label]) => `<figure><img src="${picture(art)}" alt="">${label}</figure>`).join("")}</div>
<div class="hub-sauce"><img src="${picture("bowl-peanut-tofu")}" alt="A deep bowl of rice noodles with tofu, cucumber, carrot, red cabbage and peanut sauce">
<div><h3>Sauce <span class="pending">Being redesigned</span></h3><p>The bowls here show the sauce on the site today. Its new look waits for the owner's choice, so do not copy this one or design from it.</p><p>Settled so far: it looks fluid, rich and good to eat, drawn like the food. There are three levels of thickness, thin to thick, and its color is mixed live.</p></div></div>
</section>`)}
<section class="hub-section" id="motion" aria-labelledby="motion-title">
<header class="hub-section-head"><h2 id="motion-title">Motion</h2><p>Set down like a cook plating ramen, timed like hand-drawn animation: held drawings, one contact drawing, a still beat, then rest. Here u is one unit of a bowl 200 units wide. On 2s is a new drawing every 83 ms, on 3s every 125 ms.</p></header>
<table class="hub-table">${moves}</table>
<p style="margin-top:1rem">See them move in <a href="../examples/index.html">the examples page</a>. The full table is in <a href="../brand-guidelines.md">the brand guide</a>.</p>
</section>`, "imagery section");
swap('<li><a href="#rules">', '<li><a href="#motion">Motion</a></li><li><a href="#rules">', "rules link");

fs.writeFileSync(path.join(BRAND, "brand-hub/index.html"), page);
console.log(`brand-hub/index.html: ${Math.round(page.length / 1024)} KB, ${pairs.length} text pairs`);
