// Placeholder art for sauce components: a bottle labeled with the component name.
// Usage: node scripts/art/placeholder-bottles.mjs  (writes src/art/placeholders/sauces/<id>.svg)
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = new URL("../../src/art/placeholders/sauces/", import.meta.url);

// cap color per slot
const SLOT = { base: "#f4efe6", heat: "#c8321f", acid: "#e8c93a", sweet: "#b5651d", aromatic: "#4f7d3a" };

// [id, name, slot, contents color]
const SAUCES = [
  ["s-mayo", "Mayo", "base", "#f6efd6"],
  ["s-kewpie", "Kewpie Mayo", "base", "#f3e4b0"],
  ["s-yogurt", "Greek Yogurt", "base", "#f7f5ef"],
  ["s-sour-cream", "Sour Cream", "base", "#f5f2e8"],
  ["s-tahini", "Tahini", "base", "#d9b98a"],
  ["s-peanut-butter", "Peanut Butter", "base", "#b97a3c"],
  ["s-olive-oil", "Olive Oil", "base", "#b8b03a"],
  ["s-soy", "Soy Sauce", "base", "#3a1f12"],
  ["s-honey-base", "Honey", "base", "#e0a326"],
  ["s-salsa-verde", "Salsa Verde", "base", "#7a9a3a"],
  ["s-sriracha", "Sriracha", "heat", "#d8341f"],
  ["s-gochujang", "Gochujang", "heat", "#a8281e"],
  ["s-chipotle", "Chipotle in Adobo", "heat", "#7a2e1a"],
  ["s-chili-crisp", "Chili Crisp", "heat", "#9c2a14"],
  ["s-buffalo", "Buffalo Hot Sauce", "heat", "#e0602a"],
  ["s-chili-flakes", "Chili Flakes", "heat", "#b83a22"],
  ["s-jalapeno", "Jalapeno", "heat", "#4e8a2e"],
  ["s-lime", "Lime", "acid", "#b9d65a"],
  ["s-lemon", "Lemon", "acid", "#f2df5c"],
  ["s-rice-vinegar", "Rice Vinegar", "acid", "#efe8cf"],
  ["s-cider-vinegar", "Apple Cider Vinegar", "acid", "#d39a3e"],
  ["s-pickle-brine", "Pickle Brine", "acid", "#c9cf7a"],
  ["s-honey", "Honey", "sweet", "#e0a326"],
  ["s-brown-sugar", "Brown Sugar", "sweet", "#a8743a"],
  ["s-maple", "Maple Syrup", "sweet", "#a85a1c"],
  ["s-orange-juice", "Orange Juice", "sweet", "#f39a2b"],
  ["s-ketchup", "Ketchup", "sweet", "#b8221a"],
  ["s-garlic", "Garlic", "aromatic", "#efe6cf"],
  ["s-ginger", "Ginger", "aromatic", "#e2c27a"],
  ["s-dill", "Dill", "aromatic", "#6f9a4a"],
  ["s-cilantro", "Cilantro", "aromatic", "#3f8a3a"],
  ["s-scallion", "Scallion", "aromatic", "#7fb04a"],
  ["s-sesame-oil", "Sesame Oil", "aromatic", "#9a5a1e"],
  ["s-cumin", "Cumin", "aromatic", "#9a6a2e"],
  ["s-paprika", "Smoked Paprika", "aromatic", "#a8321e"],
  ["s-mirin", "Mirin", "aromatic", "#e6c56a"],
  ["s-onion-powder", "Onion Powder", "aromatic", "#e8d8b0"],
  ["s-cucumber", "Grated Cucumber", "aromatic", "#a9cf8a"],
  ["s-sesame-seeds", "Sesame Seeds", "aromatic", "#ead9b0"],
];

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

// greedy wrap: words fill a line up to 7 chars
function lines(name) {
  const out = [];
  for (const w of name.split(" ")) {
    const last = out[out.length - 1];
    if (last && (last + " " + w).length <= 7) out[out.length - 1] = last + " " + w;
    else out.push(w);
  }
  return out;
}

function bottle([id, name, slot, fill]) {
  const ls = lines(name);
  const longest = Math.max(...ls.map((l) => l.length));
  const size = Math.min(26, Math.floor(108 / (longest * 0.6)));
  const y0 = 208 - (ls.length - 1) * size * 0.55;
  const text = ls
    .map((l, i) => `<text x="160" y="${(y0 + i * size * 1.1).toFixed(1)}">${esc(l)}</text>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320" role="img" aria-label="${esc(name)}">
<ellipse cx="160" cy="300" rx="78" ry="9" fill="#000" opacity=".12"/>
<rect x="132" y="22" width="56" height="34" rx="8" fill="${SLOT[slot]}" stroke="#2b2118" stroke-opacity=".25" stroke-width="2"/>
<path d="M140 56h40v24c0 10 46 22 46 52v148a20 20 0 0 1-20 20H114a20 20 0 0 1-20-20V132c0-30 46-42 46-52z" fill="${fill}" stroke="#2b2118" stroke-opacity=".25" stroke-width="2"/>
<path d="M108 136c4-16 18-24 30-30v170h-14a16 16 0 0 1-16-16z" fill="#fff" opacity=".22"/>
<rect x="100" y="160" width="120" height="104" rx="10" fill="#fffaf0" stroke="#2b2118" stroke-opacity=".2" stroke-width="2"/>
<g font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-weight="700" font-size="${size}" fill="#2b2118" text-anchor="middle" dominant-baseline="middle">${text}</g>
<rect x="100" y="246" width="120" height="6" fill="${SLOT[slot]}" opacity=".9"/>
</svg>
`;
}

mkdirSync(OUT, { recursive: true });
for (const s of SAUCES) writeFileSync(new URL(`${s[0]}.svg`, OUT), bottle(s));
console.log(`wrote ${SAUCES.length} bottles`);
