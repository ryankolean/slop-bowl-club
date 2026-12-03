// Share-link meta for /s/:code (spec, Sharing and Codec; C11). The shell's head carries default OG
// tags; a valid canonical code swaps in the bowl's name, summary and preview image. Anything else
// keeps the defaults, so no request text ever reaches the HTML.
import type { Allergen, Bowl } from "../src/contracts/domain.ts";
import { ART_VERSION } from "../src/art/version.ts";
import { componentById, ingredientById } from "../src/data/index.ts";
import { CodecError, decode, encode } from "../src/lib/codec.ts";
import { deriveBowl } from "../src/lib/derive.ts";
import { roundMacros } from "../src/lib/macros.ts";

export type ShareMeta = { title: string; description: string; image: string };

const ALLERGEN_LABEL: Record<Allergen, string> = {
  peanut: "peanut",
  treenut: "tree nut",
  sesame: "sesame",
  soy: "soy",
  gluten: "gluten",
  dairy: "dairy",
  egg: "egg",
  fish: "fish",
  shellfish: "shellfish",
};

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  '"': "&quot;",
  "'": "&#39;",
  "<": "&lt;",
  ">": "&gt;",
};

export function escapeAttr(value: string): string {
  return value.replace(/[&"'<>]/g, (ch) => ESCAPES[ch] ?? ch);
}

// The server rejects retired codes (spec, API): no preview image can ever be stored for one.
function hasRetired(bowl: Bowl): boolean {
  const picks = [...bowl.base, ...bowl.protein, ...bowl.veg];
  return (
    picks.some((p) => ingredientById(p.id)?.retired === true) ||
    bowl.sauces.some((s) => s.some((id) => componentById(id)?.retired === true))
  );
}

// Null for any code that is not a valid, canonical, unretired bowl: the caller keeps the defaults.
export function shareMeta(code: string, origin: string): ShareMeta | null {
  const r = decode(code);
  if (!r.ok || hasRetired(r.bowl) || encode(r.bowl) !== code) return null;
  try {
    const d = deriveBowl(r.bowl);
    const m = roundMacros(d.macros);
    const picks = [...r.bowl.base, ...r.bowl.protein, ...r.bowl.veg];
    const parts = [
      ...picks.map((p) => ingredientById(p.id)?.name ?? p.id),
      ...d.sauces.map((s) => s.name),
    ];
    const allergens =
      d.allergens.length > 0
        ? `Contains ${d.allergens.map((a) => ALLERGEN_LABEL[a]).join(", ")}.`
        : "No major allergens.";
    return {
      title: d.name,
      description: `${parts.join(", ")}. ${m.kcal} kcal, P ${m.protein} g, C ${m.carbs} g, F ${m.fat} g. ${allergens}`,
      image: `${origin}/img/v${ART_VERSION}/${code}.jpg`,
    };
  } catch (e) {
    if (e instanceof CodecError) return null;
    throw e;
  }
}

function setContent(value: string): HTMLRewriterElementContentHandlers {
  return {
    element(el) {
      // workerd writes attribute values verbatim, so the value is escaped here.
      el.setAttribute("content", escapeAttr(value));
    },
  };
}

// Always marks the page noindex (share links are infinite); swaps the OG tags only for a bowl.
export function rewriteShareMeta(res: Response, meta: ShareMeta | null): Response {
  let rw = new HTMLRewriter().on('meta[name="robots"]', setContent("noindex"));
  if (meta) {
    rw = rw
      .on('meta[property="og:title"]', setContent(meta.title))
      .on('meta[property="og:description"]', setContent(meta.description))
      .on('meta[property="og:image"]', setContent(meta.image));
  }
  return rw.transform(res);
}
