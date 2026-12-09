// The brand face, M PLUS Rounded 1c (OFL, public/fonts/OFL.txt; D9), self-hosted because the CSP
// allows no font CDN. Latin subsets only (Basic Latin, Latin-1, punctuation, euro, trademark, minus;
// no hinting), about 13 KB a weight: the full family is about 3.5 MB a weight for its Japanese glyphs.
//
// Registered from script rather than CSS @font-face: in CSS the faces start at the highest priority
// in the same frame as the bowl image, the LCP, and on a slow phone they held it back past the
// Lighthouse budget. So they are registered once the page has loaded and settled, and text paints in
// the fallback until then (`swap`). There is no quiet way to ask the HTTP cache first: a
// `cache: "only-if-cached"` miss logs a network error to the console.
const FAMILY = "M PLUS Rounded 1c";
const WEIGHTS = [400, 500, 700, 800, 900] as const;
const RANGE = "U+0020-007E, U+00A0-00FF, U+2010-2027, U+2030-203A, U+20AC, U+2122, U+2212";
// After `load`, the app is still fetching its route chunks and painting the bowl; this waits that out.
const SETTLE_MS = 1000;
const IDLE_TIMEOUT_MS = 1000;

export function fontUrl(weight: number): string {
  return `/fonts/m-plus-rounded-1c-latin-${String(weight)}.woff2`;
}

let added = false;

/** Register every weight now. Each file loads when text first uses it. Safe to call again. */
export function addBrandFonts(): void {
  if (added || typeof FontFace !== "function" || !("fonts" in document)) return;
  added = true;
  for (const weight of WEIGHTS) {
    const face = new FontFace(FAMILY, `url("${fontUrl(weight)}") format("woff2")`, {
      weight: String(weight),
      display: "swap",
      unicodeRange: RANGE,
    });
    document.fonts.add(face);
  }
}

function afterSettle(run: () => void): void {
  const idle = (): void => {
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS });
    } else {
      run();
    }
  };
  const wait = (): void => {
    setTimeout(idle, SETTLE_MS);
  };
  if (document.readyState === "complete") wait();
  else addEventListener("load", wait, { once: true });
}

/** Register the brand face once the first load has settled. */
export function loadBrandFonts(): void {
  afterSettle(addBrandFonts);
}
