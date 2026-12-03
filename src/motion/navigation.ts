// Interruptibility (spec): any navigation input finishes running motion. Route changes and overlays
// push history entries, step changes replace the current one and Back pops, so the Navigation API's
// `navigate` event sees all of them; `popstate` covers browsers without that API.
export function watchNavigation(onNavigate: () => void): void {
  if (typeof window === "undefined") return;
  window.addEventListener("popstate", onNavigate);
  // Older browsers have no Navigation API.
  const nav: unknown = Reflect.get(window, "navigation");
  if (nav instanceof EventTarget) nav.addEventListener("navigate", onNavigate);
}
