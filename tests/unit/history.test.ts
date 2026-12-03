// The C10 history adapter on the browser History API (spec, Navigation and history): opening an
// overlay pushes an entry, a UI close goes back without re-closing it, and only a real Back
// (popstate) runs the entry's onPop, top entry first.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHistory } from "../../src/platform/history.ts";

function popstate(state: unknown): void {
  window.dispatchEvent(new PopStateEvent("popstate", { state }));
}

describe("history adapter", () => {
  beforeEach(() => {
    window.history.replaceState(null, "");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("pushes one browser entry per overlay without changing the URL", () => {
    const h = createHistory();
    const before = window.history.length;
    const url = location.href;
    h.push("sheet", () => undefined);
    expect(window.history.length).toBe(before + 1);
    expect(location.href).toBe(url);
  });

  it("a UI close goes back once and does not run onPop", () => {
    const h = createHistory();
    const onPop = vi.fn();
    const back = vi.spyOn(window.history, "back").mockImplementation(() => undefined);
    h.push("sheet", onPop);
    const state: unknown = window.history.state;
    h.pop();
    expect(back).toHaveBeenCalledTimes(1);
    // The popstate that history.back() causes is ours: swallowed.
    popstate(state);
    expect(onPop).not.toHaveBeenCalled();
  });

  it("does not go back when the top entry is not ours", () => {
    const h = createHistory();
    const back = vi.spyOn(window.history, "back").mockImplementation(() => undefined);
    h.pop();
    h.push("sheet", () => undefined);
    // Something else replaced our entry (a router, another tab of code).
    window.history.replaceState({ other: true }, "");
    h.pop();
    expect(back).not.toHaveBeenCalled();
  });

  it("Back closes the top overlay first, then the one under it", () => {
    const h = createHistory();
    const sheet = vi.fn();
    const reveal = vi.fn();
    h.push("reveal", reveal);
    const revealState: unknown = window.history.state;
    h.push("sheet", sheet);

    popstate(revealState);
    expect(sheet).toHaveBeenCalledTimes(1);
    expect(reveal).not.toHaveBeenCalled();

    popstate(null);
    expect(reveal).toHaveBeenCalledTimes(1);
    expect(sheet).toHaveBeenCalledTimes(1);
  });

  it("treats entries from before a reload as below every live one", () => {
    const old = createHistory();
    old.push("sheet", () => undefined);
    const stale: unknown = window.history.state;
    const h = createHistory();
    const onPop = vi.fn();
    h.push("sheet", onPop);
    // Landing on the old page's entry is still below our entry: ours closes.
    popstate(stale);
    expect(onPop).toHaveBeenCalledTimes(1);
  });

  it("replaceStep stores the step and keeps the overlay entry", () => {
    const h = createHistory();
    const back = vi.spyOn(window.history, "back").mockImplementation(() => undefined);
    h.push("sheet", () => undefined);
    h.replaceStep("veg");
    expect(window.history.state).toMatchObject({ step: "veg" });
    h.pop();
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("reports standalone display mode", () => {
    const h = createHistory();
    expect(h.standalone()).toBe(false);
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q === "(display-mode: standalone)" }));
    expect(createHistory().standalone()).toBe(true);
    vi.unstubAllGlobals();
  });
});
