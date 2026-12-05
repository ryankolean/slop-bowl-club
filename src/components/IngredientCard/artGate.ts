// Card photos wait for the bowl (T21b, SUMMIT-540). The bowl photo is the builder's largest paint.
// The grid's lazy photos used to start in the frame the bowl first laid out, shared the network
// with it and finished before it painted, which mobile Lighthouse counts against LCP. A hidden lazy
// image never starts loading, so cards keep their photo hidden (behind the same loading shimmer)
// until the bowl's own art has decoded and then painted. "Painted" is the first largest-contentful-
// paint entry since the cards mounted (the bowl is that paint on the builder); browsers without
// LCP entries wait two frames and a short delay instead, since a frame's rAF runs before the frame
// is on screen. The cap opens the gate whatever happens, so a failed or slow bowl photo never
// starves the grid. The gate is page-wide and opens once.
import { useSyncExternalStore } from "react";
import { findArt } from "../../art/placement.ts";

export const ART_GATE_CAP_MS = 1500;
/** Without LCP entries: the wait after two frames for the bowl's frame to reach the screen. */
export const ART_GATE_SETTLE_MS = 250;
const BOWL_ART = ["bowl", "linen"] as const;

let open = false;
let started = false;
const listeners = new Set<() => void>();
let lcp: PerformanceObserver | null = null;

function release(): void {
  if (open) return;
  open = true;
  lcp?.disconnect();
  lcp = null;
  for (const l of listeners) l();
}

function decoded(src: string): Promise<void> {
  const img = new Image();
  img.src = src;
  return typeof img.decode === "function" ? img.decode().catch(() => undefined) : Promise.resolve();
}

function twoFrames(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        resolve();
      });
    });
  });
}

// Resolves on the first LCP entry for a paint after `since`; never resolves without the API.
function paintedSince(since: number): Promise<void> {
  return new Promise((resolve) => {
    if (
      typeof PerformanceObserver === "undefined" ||
      !PerformanceObserver.supportedEntryTypes.includes("largest-contentful-paint")
    )
      return;
    lcp = new PerformanceObserver((list) => {
      if (list.getEntries().some((e) => e.startTime >= since)) resolve();
    });
    lcp.observe({ type: "largest-contentful-paint", buffered: true });
  });
}

function settled(): Promise<void> {
  return twoFrames().then(
    () =>
      new Promise((resolve) => {
        setTimeout(resolve, ART_GATE_SETTLE_MS);
      }),
  );
}

function start(): void {
  if (started) return;
  started = true;
  const since = performance.now();
  setTimeout(release, ART_GATE_CAP_MS);
  const srcs = BOWL_ART.flatMap((id) => {
    const src = findArt(id)?.hero.src;
    return src ? [src] : [];
  });
  const painted = paintedSince(since);
  void Promise.all(srcs.map(decoded))
    .then(() => Promise.race([painted, settled()]))
    .then(release);
}

function subscribe(onChange: () => void): () => void {
  start();
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

/** False until the bowl's art has painted (or the cap passed); then true for the page's life. */
export function useArtGate(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => open,
    () => false,
  );
}
