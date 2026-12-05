// T21b (SUMMIT-540): the page the app opens on starts loading with the router module, so `/build`
// and `/s/:code` fetch their chunks while the shell renders instead of after React first renders
// the lazy page.
import { afterEach, describe, expect, it, vi } from "vitest";

const loaded: string[] = [];

function mockPages(): void {
  vi.doMock("../../src/pages/Build.tsx", () => {
    loaded.push("Build");
    return { default: () => null };
  });
  vi.doMock("../../src/pages/About.tsx", () => {
    loaded.push("About");
    return { default: () => null };
  });
}

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
}

afterEach(() => {
  loaded.length = 0;
  vi.doUnmock("../../src/pages/Build.tsx");
  vi.doUnmock("../../src/pages/About.tsx");
  vi.resetModules();
  window.history.replaceState(null, "", "/");
});

describe("initial route preload", () => {
  it.each([
    ["/build", "Build"],
    ["/s/ARAEQlMcSNH0WKjM4PUJIA", "Build"],
    ["/about", "About"],
  ])("opening %s starts the %s chunk before anything renders", async (path, page) => {
    vi.resetModules();
    mockPages();
    window.history.replaceState(null, "", path);
    await import("../../src/router.ts");
    await settle();
    expect(loaded).toEqual([page]);
  });

  it("an unknown path preloads nothing", async () => {
    vi.resetModules();
    mockPages();
    window.history.replaceState(null, "", "/nope/at/all");
    await import("../../src/router.ts");
    await settle();
    expect(loaded).toEqual([]);
  });
});
