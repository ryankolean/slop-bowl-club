// `/build` is a lazy route module (src/router.ts). The first mount in a test file starts its dynamic
// import, which transforms the whole builder module graph; on a loaded machine that takes longer
// than `findBy*`'s 1 s default, so the first tests to mount timed out, and tests that query the page
// synchronously right after `render` (fake timers) passed only when an earlier test had loaded it.
// Loading it once in `beforeAll` resolves React's lazy wrapper before any test runs, so every later
// mount renders the page in the same act as `render`.
import { act, cleanup, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { App } from "../../../src/App.tsx";
import { clearToast } from "../../../src/components/Toast/index.ts";

/** A bound on the one-time module load, for `beforeAll(loadBuildPage, BUILD_PAGE_LOAD_MS)`. */
export const BUILD_PAGE_LOAD_MS = 60_000;

export async function loadBuildPage(): Promise<void> {
  await import("../../../src/pages/Build.tsx");
  render(createElement(App, { initialPath: "/build" }));
  // Shorter than the hook, so a page that never renders fails with findBy's DOM dump.
  await screen.findByTestId("page-build", undefined, { timeout: BUILD_PAGE_LOAD_MS - 5_000 });
  act(() => {
    clearToast();
  });
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
}
