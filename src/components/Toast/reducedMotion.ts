// The OS setting, or the fixture route's forced flag (`html[data-reduced-motion="true"]`).
export function prefersReducedMotion(): boolean {
  if (document.documentElement.dataset["reducedMotion"] === "true") return true;
  return typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;
}
