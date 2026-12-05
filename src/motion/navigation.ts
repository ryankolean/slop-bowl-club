// Interruptibility (spec): any navigation input finishes running motion. Route changes and overlays
// push history entries, step changes replace the current one and Back pops, so the Navigation API
// sees all of them; `popstate` covers browsers without that API.
//
// A replace that keeps the URL and the builder step is not navigation input. BuilderLayout's mount
// effect records the step it shows (`replaceStep`, C10) on an entry that has none yet, or the same
// one again after a reload, and finishing motion there killed motion started in the same commit,
// such as a Rebuild's replay (T25d, SUMMIT-537). `currententrychange` fires after the entry
// changes, so the new step is readable and compared with the one before.
//
// The app's own Back is not navigation input either. Closing an overlay from inside the app (Esc,
// a scrim tap, the swipe) pops its entry with `history.back()`, and finishing motion on that
// traverse snapped the Popover close and Scrim fades to their end (T25e, SUMMIT-538). The history
// adapter marks those Backs; a user Back or Forward still finishes motion.
import { isOwnBack } from "../platform/history.ts";

type Entry = { url: string; step: unknown };

/** The `step` key is the one `replaceStep` in `src/platform/history.ts` writes. */
function current(): Entry {
  const state: unknown = window.history.state;
  const step: unknown =
    typeof state === "object" && state !== null ? Reflect.get(state, "step") : undefined;
  return { url: window.location.href, step };
}

function realChange(type: unknown, before: Entry, after: Entry): boolean {
  if (type !== "replace" || after.url !== before.url) return true;
  return before.step !== undefined && after.step !== before.step;
}

export function watchNavigation(onNavigate: () => void): void {
  if (typeof window === "undefined") return;
  window.addEventListener("popstate", (e) => {
    if (!isOwnBack(e)) onNavigate();
  });
  // Older browsers have no Navigation API.
  const nav: unknown = Reflect.get(window, "navigation");
  if (!(nav instanceof EventTarget)) return;
  let last = current();
  nav.addEventListener("currententrychange", (e) => {
    const before = last;
    last = current();
    const type: unknown = Reflect.get(e, "navigationType");
    if (type === "traverse" && isOwnBack()) return;
    if (realChange(type, before, last)) onNavigate();
  });
}
