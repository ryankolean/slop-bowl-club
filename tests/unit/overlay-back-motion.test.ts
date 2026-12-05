import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchNavigation } from "../../src/motion/navigation.ts";
import { createHistory } from "../../src/platform/history.ts";

// T25e (SUMMIT-538): closing an overlay from inside the app (Esc, a scrim tap, the swipe) goes back
// with `history.back()`, and the history adapter swallows that popstate. Motion must not finish on
// it either, or the Popover close and Scrim fades (registered by T11c) snap to their end. A user
// Back or Forward still finishes motion (spec, Interruptibility).
//
// jsdom has no Navigation API and does not traverse on `history.back()`, so the stub plays the
// browser: Chromium and WebKit both fire `navigate`, then `currententrychange`, then `popstate`,
// all after `back()` has returned (checked in both engines for this task).

let nav: EventTarget | null;
let entries = 0;
// Chromium and WebKit order; the other order is checked too, so the fix does not lean on it.
let popstateFirst = false;

function traverse(state: unknown): void {
  const cec = () => {
    nav?.dispatchEvent(
      Object.assign(new Event("currententrychange"), { navigationType: "traverse" }),
    );
  };
  if (nav) {
    Reflect.set(nav, "currentEntry", { key: String(++entries) });
    nav.dispatchEvent(Object.assign(new Event("navigate"), { navigationType: "traverse" }));
    if (!popstateFirst) cec();
  }
  window.dispatchEvent(new PopStateEvent("popstate", { state }));
  if (popstateFirst) cec();
}

/** `history.back()` lands on the state below the top entry, after the call returns. */
function fakeBack(): () => Promise<void> {
  const below: unknown[] = [];
  const realPush = window.history.pushState.bind(window.history);
  vi.spyOn(window.history, "pushState").mockImplementation((state, unused, url) => {
    below.push(window.history.state);
    realPush(state, unused, url);
  });
  let pending = Promise.resolve();
  vi.spyOn(window.history, "back").mockImplementation(() => {
    const state = below.pop() ?? null;
    pending = Promise.resolve().then(() => {
      window.history.replaceState(state, "");
      traverse(state);
    });
  });
  return () => pending;
}

beforeEach(() => {
  popstateFirst = false;
  window.history.replaceState({ step: "base" }, "", "/build");
  nav = new EventTarget();
  Reflect.set(window, "navigation", nav);
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(window, "navigation");
});

describe.each([
  ["with the Navigation API", true],
  ["without the Navigation API (popstate)", false],
])("an overlay's Back %s", (_name, hasNavigation) => {
  beforeEach(() => {
    if (!hasNavigation) {
      Reflect.deleteProperty(window, "navigation");
      nav = null;
    }
  });

  it("leaves motion running when the app closes the overlay itself", async () => {
    const settled = fakeBack();
    const h = createHistory();
    const onNavigate = vi.fn();
    watchNavigation(onNavigate);
    h.push("sheet", () => undefined);
    onNavigate.mockClear();
    h.pop();
    await settled();
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it("leaves motion running whichever popstate listener runs first", async () => {
    const settled = fakeBack();
    const onNavigate = vi.fn();
    watchNavigation(onNavigate);
    const h = createHistory();
    h.push("sheet", () => undefined);
    onNavigate.mockClear();
    h.pop();
    await settled();
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it("finishes motion on a user Back that closes the overlay", () => {
    const h = createHistory();
    const onNavigate = vi.fn();
    const onPop = vi.fn();
    watchNavigation(onNavigate);
    const below: unknown = window.history.state;
    h.push("sheet", onPop);
    onNavigate.mockClear();
    window.history.replaceState(below, "");
    traverse(below);
    expect(onPop).toHaveBeenCalledTimes(1);
    expect(onNavigate).toHaveBeenCalled();
  });

  it("finishes motion on a user Back right after the app's own Back", async () => {
    const settled = fakeBack();
    const h = createHistory();
    const onNavigate = vi.fn();
    watchNavigation(onNavigate);
    h.push("sheet", () => undefined);
    h.pop();
    await settled();
    onNavigate.mockClear();
    traverse(window.history.state);
    expect(onNavigate).toHaveBeenCalled();
  });
  it("leaves motion running when popstate comes before currententrychange", async () => {
    popstateFirst = true;
    const settled = fakeBack();
    const h = createHistory();
    const onNavigate = vi.fn();
    watchNavigation(onNavigate);
    h.push("sheet", () => undefined);
    onNavigate.mockClear();
    h.pop();
    await settled();
    expect(onNavigate).not.toHaveBeenCalled();
    traverse(window.history.state);
    expect(onNavigate).toHaveBeenCalled();
  });

  it("finishes motion on a user Back that lands while the app's own Back is queued", async () => {
    const settled = fakeBack();
    const h = createHistory();
    const onNavigate = vi.fn();
    watchNavigation(onNavigate);
    h.push("sheet", () => undefined);
    h.push("sheet", () => undefined);
    onNavigate.mockClear();
    // Two closes in a row, then a user Back: three traverses in the order they started.
    h.pop();
    await settled();
    h.pop();
    await settled();
    expect(onNavigate).not.toHaveBeenCalled();
    traverse(window.history.state);
    expect(onNavigate).toHaveBeenCalled();
  });
});
