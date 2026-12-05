import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchNavigation } from "../../src/motion/navigation.ts";

// T25d (SUMMIT-537): BuilderLayout's mount effect records the shown step with `replaceState`. The
// Navigation API reports that as a navigation, and finishing motion on it killed motion started in
// the same commit (a Rebuild's replay). Only a real navigation may finish motion: a push, a
// traverse, or a replace that changes the URL or the recorded builder step. jsdom has no
// Navigation API, so a stub fires its events the way Chromium does around a History API call:
// `navigate` before the entry changes, `currententrychange` after.
type NavType = "push" | "replace" | "traverse";

let nav: EventTarget;

function fire(name: string, navigationType: NavType): void {
  nav.dispatchEvent(Object.assign(new Event(name), { navigationType }));
}

function historyCall(navigationType: NavType, change: () => void): void {
  fire("navigate", navigationType);
  change();
  fire("currententrychange", navigationType);
}

function replace(state: unknown, url?: string): void {
  historyCall("replace", () => {
    history.replaceState(state, "", url);
  });
}

function push(state: unknown, url?: string): void {
  historyCall("push", () => {
    history.pushState(state, "", url);
  });
}

beforeEach(() => {
  history.replaceState(null, "", "/build");
  nav = new EventTarget();
  Reflect.set(window, "navigation", nav);
});

afterEach(() => {
  Reflect.deleteProperty(window, "navigation");
});

describe("finishing motion on navigation", () => {
  it("leaves motion running when the builder records its step on a fresh entry", () => {
    const onNavigate = vi.fn();
    watchNavigation(onNavigate);
    replace({ step: "base" });
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it("leaves motion running when a replace keeps the URL and the step", () => {
    history.replaceState({ step: "veg" }, "");
    const onNavigate = vi.fn();
    watchNavigation(onNavigate);
    replace({ step: "veg", other: 1 });
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it("finishes motion when a replace changes the step", () => {
    history.replaceState({ step: "base" }, "");
    const onNavigate = vi.fn();
    watchNavigation(onNavigate);
    replace({ step: "protein" });
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it("finishes motion when a replace changes the URL", () => {
    const onNavigate = vi.fn();
    watchNavigation(onNavigate);
    replace(null, "/my");
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it("finishes motion on a push, even to the same URL (an overlay's entry)", () => {
    history.replaceState({ step: "base" }, "");
    const onNavigate = vi.fn();
    watchNavigation(onNavigate);
    push({ step: "base", sbc: { id: 0 } });
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it("finishes motion on a traverse (Back)", () => {
    const onNavigate = vi.fn();
    watchNavigation(onNavigate);
    historyCall("traverse", () => undefined);
    expect(onNavigate).toHaveBeenCalled();
  });

  it("compares a step change with the entry the browser landed on after Back", () => {
    history.replaceState({ step: "veg" }, "");
    const onNavigate = vi.fn();
    watchNavigation(onNavigate);
    // Back lands on an entry whose step is base; recording base there again is not a navigation.
    historyCall("traverse", () => {
      history.replaceState({ step: "base" }, "");
    });
    onNavigate.mockClear();
    replace({ step: "base" });
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it("falls back to popstate without the Navigation API", () => {
    Reflect.deleteProperty(window, "navigation");
    const onNavigate = vi.fn();
    watchNavigation(onNavigate);
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });
});
