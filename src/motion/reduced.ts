// Reduced motion as the app reads it: the OS setting, or the fixture route forcing it on.
export function prefersReducedMotion(): boolean {
  if (typeof document === "undefined") return false;
  if (document.documentElement.dataset["reducedMotion"] === "true") return true;
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}
