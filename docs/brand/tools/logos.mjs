// Builds the Slop Bowl Club logo SVGs in docs/brand/assets/logos from the brand geometry and
// M PLUS Rounded 1c Black (OFL). The wordmark is outlined, so the files render without the font.
//
//   FONT=/path/to/MPLUSRounded1c-Black.ttf OPENTYPE=/path/to/node_modules/opentype.js \
//     node docs/brand/tools/logos.mjs
//
// Neither the font nor opentype.js is a repo dependency; this runs only when the logo changes.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const opentype = require(process.env.OPENTYPE ?? "opentype.js");
const font = opentype.parse(readFileSync(process.env.FONT).buffer);
const out = join(dirname(fileURLToPath(import.meta.url)), "../assets/logos");

const C = {
  ink: "#2a2118",
  card: "#fffdf8",
  surface: "#f6f1e7",
  accent: "#b8401a",
  yolk: "#e8a33d",
  leaf: "#4f7d3a",
};

const f = (n) => +n.toFixed(2);

// One wedge of the bowl: an annular sector with a constant-width gap on each side.
function wedge(cx, cy, rIn, rOut, a0, a1, gap) {
  const pt = (r, a) => [f(cx + r * Math.cos(a)), f(cy + r * Math.sin(a))];
  const dIn = gap / 2 / rIn;
  const dOut = gap / 2 / rOut;
  const [x0, y0] = pt(rOut, a0 + dOut);
  const [x1, y1] = pt(rOut, a1 - dOut);
  const [x2, y2] = pt(rIn, a1 - dIn);
  const [x3, y3] = pt(rIn, a0 + dIn);
  return `M${x0} ${y0}A${rOut} ${rOut} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${rIn} ${rIn} 0 0 0 ${x3} ${y3}Z`;
}

// The mark on a 64 unit grid: rim, six poke-style wedges (two protein, four veg, clockwise from
// the top, the order the builder places them) around the base mound, which is negative space.
const WEDGE_COLORS = [C.accent, C.accent, C.leaf, C.yolk, C.leaf, C.yolk];
function mark({ x = 0, y = 0, s = 1, mode = "color" }) {
  const g = [];
  const cx = 32;
  const cy = 32;
  const rim = mode === "reverse" ? C.surface : C.ink;
  if (mode === "color") g.push(`<circle cx="${cx}" cy="${cy}" r="28" fill="${C.card}"/>`);
  g.push(`<circle cx="${cx}" cy="${cy}" r="28" fill="none" stroke="${rim}" stroke-width="6"/>`);
  for (let i = 0; i < 6; i++) {
    const a0 = -Math.PI / 2 + (i * Math.PI) / 3;
    const fill = mode === "color" ? WEDGE_COLORS[i] : rim;
    g.push(`<path d="${wedge(cx, cy, 10.5, 23, a0, a0 + Math.PI / 3, 2.5)}" fill="${fill}"/>`);
  }
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">${g.join("")}</g>`;
}

function text(str, size, letterSpacing = -0.01) {
  let x = 0;
  const parts = [];
  const glyphs = font.stringToGlyphs(str);
  glyphs.forEach((gl, i) => {
    parts.push(gl.getPath(x, 0, size).toPathData(2));
    x += (gl.advanceWidth / font.unitsPerEm) * size + letterSpacing * size;
    if (i < glyphs.length - 1) x += (font.getKerningValue(gl, glyphs[i + 1]) / font.unitsPerEm) * size;
  });
  const d = parts.join("");
  // OS/2 v1 has no cap height, so measure the H.
  const capH = -font.charToGlyph("H").getPath(0, 0, size).getBoundingBox().y1;
  return { d, width: x - letterSpacing * size, capH };
}

const svg = (w, h, body, title) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(w)} ${f(h)}" width="${f(w)}" height="${f(h)}" role="img" aria-label="${title}"><title>${title}</title>${body}</svg>\n`;

const files = {};

files["mark.svg"] = svg(64, 64, mark({}), "Slop Bowl Club");
files["mark-mono.svg"] = svg(64, 64, mark({ mode: "mono" }), "Slop Bowl Club");
files["mark-reverse.svg"] = svg(64, 64, mark({ mode: "reverse" }), "Slop Bowl Club");

// Horizontal lockup: mark height = 2.4 x cap height, gap = 0.5 mark.
{
  const t = text("Slop Bowl Club", 64);
  const m = t.capH * 2.4;
  const gap = m * 0.32;
  const pad = 0;
  const h = m;
  const baseline = h / 2 + t.capH / 2;
  const w = m + gap + t.width;
  for (const [name, mode, fill] of [
    ["logo-horizontal.svg", "color", C.ink],
    ["logo-horizontal-mono.svg", "mono", C.ink],
    ["logo-horizontal-reverse.svg", "reverse", C.surface],
  ]) {
    files[name] = svg(
      w + pad * 2,
      h,
      mark({ x: pad, s: m / 64, mode }) + `<path transform="translate(${f(pad + m + gap)} ${f(baseline)})" d="${t.d}" fill="${fill}"/>`,
      "Slop Bowl Club",
    );
  }
}

// Stacked lockup: mark over two lines, "Slop Bowl" / "Club", centered.
{
  const size = 64;
  const l1 = text("Slop Bowl", size);
  const l2 = text("Club", size);
  const lead = l1.capH * 1.55;
  const m = l1.capH * 2.6;
  const gap = l1.capH * 0.9;
  const w = Math.max(l1.width, m);
  const h = m + gap + l1.capH + lead;
  for (const [name, mode, fill] of [
    ["logo-stacked.svg", "color", C.ink],
    ["logo-stacked-reverse.svg", "reverse", C.surface],
  ]) {
    files[name] = svg(
      w,
      h,
      mark({ x: (w - m) / 2, s: m / 64, mode }) +
        `<path transform="translate(${f((w - l1.width) / 2)} ${f(m + gap + l1.capH)})" d="${l1.d}" fill="${fill}"/>` +
        `<path transform="translate(${f((w - l2.width) / 2)} ${f(m + gap + l1.capH + lead)})" d="${l2.d}" fill="${fill}"/>`,
      "Slop Bowl Club",
    );
  }
}

// Favicon: the color mark, unsized so the browser scales it.
files["favicon.svg"] = svg(64, 64, mark({}), "Slop Bowl Club").replace(' width="64" height="64"', "");

for (const [name, body] of Object.entries(files)) writeFileSync(join(out, name), body);
console.log(Object.keys(files).join("\n"));
