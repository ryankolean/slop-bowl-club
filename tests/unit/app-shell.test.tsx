// The App entry (C9) and the header (F01): logo home, My bowls, the sound toggle, the standalone
// back arrow (N01), and App props seeding the shared filters and overlay stores.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type AppMod = typeof import("../../src/App.tsx");
type PlatformMod = typeof import("../../src/platform/index.ts");

let App: AppMod["App"];
let platform: PlatformMod;

beforeEach(async () => {
  // useFilters and useOverlay are module stores, so each test gets fresh modules.
  vi.resetModules();
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  ({ App } = await import("../../src/App.tsx"));
  platform = await import("../../src/platform/index.ts");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function settle() {
  // Pages are lazy modules; let them resolve.
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

describe("Header", () => {
  it("shows the logo as the page h1, linking home", async () => {
    render(<App initialPath="/build" />);
    await settle();
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1.textContent).toBe("Slop Bowl Club");
    expect(h1.closest("[data-testid=app-shell]")).not.toBeNull();
    expect(screen.getByTestId("header-logo").getAttribute("href")).toBe("/");
  });

  it("goes home when the logo is tapped", async () => {
    render(<App initialPath="/build" />);
    await settle();
    fireEvent.click(screen.getByTestId("header-logo"));
    expect(await screen.findByTestId("page-landing")).toBeTruthy();
  });

  it("links My bowls and labels it", async () => {
    render(<App initialPath="/build" />);
    await settle();
    const my = screen.getByTestId("header-my");
    expect(my.getAttribute("href")).toBe("/my");
    expect(my.getAttribute("aria-label")).toBe("My bowls");
  });

  it("toggles sound with aria-pressed and the audio adapter", async () => {
    render(<App initialPath="/build" />);
    await settle();
    const sound = screen.getByTestId("header-sound");
    expect(sound.getAttribute("aria-label")).toBe("Sound");
    expect(sound.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(sound);
    expect(sound.getAttribute("aria-pressed")).toBe("false");
    expect(platform.getPlatform().audio.muted()).toBe(true);
  });

  it("hides the back arrow in the browser", async () => {
    render(<App initialPath="/build" />);
    await settle();
    expect(screen.queryByTestId("header-back")).toBeNull();
  });

  it("shows a back arrow when installed, on every route except the landing", async () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => undefined);
    const { unmount } = render(<App initialPath="/build" flags={{ standalone: true }} />);
    await settle();
    fireEvent.click(screen.getByTestId("header-back"));
    expect(back).toHaveBeenCalledTimes(1);
    unmount();
    render(<App initialPath="/" flags={{ standalone: true }} />);
    await settle();
    expect(screen.queryByTestId("header-back")).toBeNull();
  });

  it("asks the history adapter whether the app is installed", async () => {
    vi.spyOn(platform.getPlatform().history, "standalone").mockReturnValue(true);
    render(<App initialPath="/my" />);
    await settle();
    expect(screen.getByTestId("header-back")).toBeTruthy();
  });
});

describe("App", () => {
  it.each([
    ["/", "page-landing"],
    ["/build", "page-build"],
    ["/s/abc", "page-build"],
    ["/bowls/green-goddess", "page-archetype"],
    ["/about", "page-about"],
    ["/my", "page-my"],
    ["/feed", "page-feed"],
    ["/b/7", "page-published"],
  ])("renders %s through its page module", async (path, testId) => {
    render(<App initialPath={path} />);
    expect(await screen.findByTestId(testId)).toBeTruthy();
  });

  it("starts the builder in the given state", async () => {
    render(
      <App
        initialPath="/build"
        initialState={{
          ...(await import("../../src/state/reducer.ts")).initialState,
          step: "veg",
        }}
      />,
    );
    expect((await screen.findByTestId("tab-veg")).getAttribute("aria-selected")).toBe("true");
  });

  it("seeds the shared filters and overlay stores from its props", async () => {
    const { useFilters } = await import("../../src/state/filters.ts");
    const { useOverlay } = await import("../../src/state/ui.ts");
    let seen: unknown[] = [];
    function Probe() {
      const [f] = useFilters();
      const [o] = useOverlay();
      seen = [f, o];
      return null;
    }
    render(
      <>
        <App
          initialPath="/build"
          filters={{ diet: "vegan", freeOf: ["soy"] }}
          overlay="legend"
        />
        <Probe />
      </>,
    );
    await settle();
    expect(seen).toEqual([{ diet: "vegan", freeOf: ["soy"] }, "legend"]);
  });
});
