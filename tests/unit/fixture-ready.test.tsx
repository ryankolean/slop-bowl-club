import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { FixtureRoute } from "../../src/dev/FixtureRoute";

// T11a (SUMMIT-531): an app-harness fixture's page is a lazy chunk, so `data-fixture-ready` must not
// turn true until that page has mounted. A MutationObserver reads the DOM in the same task as the
// attribute flip, the way a spec's `page.evaluate` right after the flag would.
let root: Root | null = null;

function pageWhenReady(host: HTMLElement): Promise<boolean> {
  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      const wrapper = host.querySelector('[data-testid="fixture-root"]');
      if (wrapper?.getAttribute("data-fixture-ready") !== "true") return;
      observer.disconnect();
      resolve(wrapper.querySelector('[data-testid="page-my"]') !== null);
    });
    observer.observe(host, { subtree: true, childList: true, attributes: true });
  });
}

describe("fixture ready flag", () => {
  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    document.body.innerHTML = "";
    delete document.documentElement.dataset["reducedMotion"];
  });

  it("turns true only once the lazy page has mounted (w11)", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const ready = pageWhenReady(host);
    root = createRoot(host);
    let pageMounted: boolean | undefined;
    void ready.then((v) => (pageMounted = v));
    act(() => {
      root?.render(<FixtureRoute id="w11" />);
    });
    // act() flushes React's work when each scope ends, so step it until the flag flips.
    for (let i = 0; i < 200 && pageMounted === undefined; i++) {
      await act(() => new Promise((r) => setTimeout(r, 10)));
    }
    expect(pageMounted).toBe(true);
  });
});
