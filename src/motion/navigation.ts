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
// adapter counts those Backs, and each traverse claims the oldest one not yet matched: traverses
// land in the order they start, so a user Back or Forward finds none left and still finishes motion.
import { ownBackCount } from "../platform/history.ts";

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

function entryKey(nav: EventTarget): unknown {
  const entry: unknown = Reflect.get(nav, "currentEntry");
  return typeof entry === "object" && entry !== null ? Reflect.get(entry, "key") : undefined;
}

export function watchNavigation(onNavigate: () => void): void {
  if (typeof window === "undefined") return;
  let matched = ownBackCount();
  const claim = (): boolean => {
    if (ownBackCount() <= matched) return false;
    matched++;
    return true;
  };
  // A page restored from the back/forward cache can have lost a traverse it was waiting for.
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) matched = ownBackCount();
  });
  // Older browsers have no Navigation API: one popstate per traverse.
  const nav: unknown = Reflect.get(window, "navigation");
  if (!(nav instanceof EventTarget)) {
    window.addEventListener("popstate", () => {
      if (!claim()) onNavigate();
    });
    return;
  }
  // With it, a traverse fires both `currententrychange` and `popstate` (in that order in Chromium
  // and WebKit). Whichever comes first claims for the traverse, and the other, landing on the same
  // entry, reuses that answer, so one traverse never claims twice.
  let decided: { key: unknown; own: boolean } | null = null;
  const ownTraverse = (): boolean => {
    const key = entryKey(nav);
    if (decided !== null && decided.key === key) {
      const { own } = decided;
      decided = null;
      return own;
    }
    decided = { key, own: claim() };
    return decided.own;
  };
  window.addEventListener("popstate", () => {
    if (!ownTraverse()) onNavigate();
  });
  let last = current();
  nav.addEventListener("currententrychange", (e) => {
    const before = last;
    last = current();
    const type: unknown = Reflect.get(e, "navigationType");
    if (type === "traverse") {
      if (!ownTraverse()) onNavigate();
      return;
    }
    decided = null;
    if (realChange(type, before, last)) onNavigate();
  });
}
