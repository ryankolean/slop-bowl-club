// The Build page (T30a): the builder composed from the real parts, the shared-link load and the
// broken-link screen, Save to My bowls, and the mounted toast, offline and live regions. The lazy
// page loads once before the tests (support/buildPage.ts), so no test races its import.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";
import { App } from "../../src/App.tsx";
import { clearToast } from "../../src/components/Toast/index.ts";
import type { Bowl } from "../../src/contracts/domain.ts";
import { encode } from "../../src/lib/codec.ts";
import { getPlatform } from "../../src/platform/index.ts";
import { listBowls } from "../../src/state/myBowls.ts";
import { initialState } from "../../src/state/reducer.ts";
import type { BowlState } from "../../src/state/types.ts";
import { useOverlay } from "../../src/state/ui.ts";
import { BUILD_PAGE_LOAD_MS, loadBuildPage } from "./support/buildPage.ts";

const BOWL: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "regular" }],
  veg: [{ id: "broccoli", portion: "regular" }],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};

const READY: BowlState = { ...initialState, step: "sauce", bowl: BOWL };
const REVEALED: BowlState = { ...READY, revealed: true };

let closeOverlay: () => void = () => undefined;
function OverlayReset() {
  const [, set] = useOverlay();
  useEffect(() => {
    closeOverlay = () => {
      set(null);
    };
  }, [set]);
  return null;
}

let push: MockInstance;

beforeAll(loadBuildPage, BUILD_PAGE_LOAD_MS);

beforeEach(() => {
  // jsdom 31.3 ships matchMedia; these tests cover the narrow layout, which the page picks when
  // matchMedia is missing.
  vi.stubGlobal("matchMedia", undefined);
  sessionStorage.clear();
  localStorage.clear();
  push = vi.spyOn(getPlatform().history, "push").mockImplementation(() => undefined);
  vi.spyOn(getPlatform().history, "pop").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  act(() => {
    closeOverlay();
    clearToast();
  });
  cleanup();
  vi.restoreAllMocks();
});

function mount(path: string, state?: BowlState, flags?: { offline?: boolean }) {
  return render(
    <>
      <OverlayReset />
      <App
        initialPath={path}
        {...(state ? { initialState: state } : {})}
        {...(flags ? { flags } : {})}
      />
    </>,
  );
}

describe("Build page", () => {
  it("composes the builder zones from the real parts", async () => {
    mount("/build", { ...initialState, step: "protein", bowl: { ...BOWL, veg: [], sauces: [] } });
    expect(await screen.findByTestId("page-build")).toBeTruthy();
    for (const zone of ["bowl", "tabs", "steprow", "grid", "actionbar"]) {
      expect(screen.getByTestId(zone)).toBeTruthy();
    }
    expect(screen.getByTestId("meter").querySelector('[data-testid="protein-meter"]')).toBeTruthy();
    expect(screen.getByTestId("bowl").querySelector('[data-layer="floor-0"]')).toBeTruthy();
    expect(screen.getByTestId("card-chicken-thigh")).toBeTruthy();
    expect(screen.queryByTestId("card-rice-jasmine")).toBeNull();
    expect(screen.getByTestId("legend-open")).toBeTruthy();
    expect(screen.getByTestId("filterbar-open")).toBeTruthy();
  });

  it("mounts the toast host, the offline region and the live region", async () => {
    mount("/build");
    await screen.findByTestId("page-build");
    expect(screen.getByTestId("toast-region")).toBeTruthy();
    expect(screen.getByTestId("offline-region")).toBeTruthy();
    expect(screen.getByTestId("build-live")).toBeTruthy();
    expect(screen.queryByTestId("offline-banner")).toBeNull();
  });

  it("shows the offline banner for the offline flag", async () => {
    mount("/build", undefined, { offline: true });
    expect(await screen.findByTestId("offline-banner")).toBeTruthy();
  });

  it("gives the card grid a single tab stop", async () => {
    mount("/build");
    await screen.findByTestId("page-build");
    const bodies = Array.from(document.querySelectorAll('[data-testid$="-body"]'));
    expect(bodies.length).toBeGreaterThan(1);
    expect(bodies.filter((b) => b.getAttribute("tabindex") === "0")).toHaveLength(1);
  });

  it("moves along the cards with the arrow keys and keeps the tab stop on the last one", async () => {
    mount("/build");
    await screen.findByTestId("page-build");
    const bodies = Array.from(document.querySelectorAll<HTMLElement>('[data-testid$="-body"]'));
    act(() => {
      bodies[0]?.focus();
    });
    fireEvent.keyDown(bodies[0] as HTMLElement, { key: "ArrowRight" });
    expect(document.activeElement).toBe(bodies[1]);
    expect(bodies[1]?.getAttribute("tabindex")).toBe("0");
    expect(bodies[0]?.getAttribute("tabindex")).toBe("-1");
    fireEvent.keyDown(bodies[1] as HTMLElement, { key: "End" });
    expect(document.activeElement).toBe(bodies.at(-1));
  });

  it("picks a card and enables Next", async () => {
    mount("/build");
    const next = await screen.findByTestId("actionbar-next");
    expect(next.hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByTestId("card-rice-jasmine-body"));
    expect(screen.getByTestId("actionbar-next").hasAttribute("disabled")).toBe(false);
  });

  it("shows the Reveal in Reveal mode with the real bowl as its art", async () => {
    mount("/build", REVEALED);
    expect(await screen.findByTestId("reveal")).toBeTruthy();
    expect(screen.getByTestId("builder").getAttribute("data-mode")).toBe("reveal");
    expect(screen.queryByTestId("actionbar")).toBeNull();
    expect(screen.getByTestId("reveal-art").querySelector('[data-layer="floor-0"]')).toBeTruthy();
  });

  it("saves the bowl to My bowls from the Reveal", async () => {
    mount("/build", REVEALED);
    fireEvent.click(await screen.findByTestId("reveal-save"));
    const saved = listBowls();
    expect(saved.map((b) => b.code)).toEqual([encode(BOWL)]);
    expect(screen.getByTestId("reveal-save").textContent).toBe("Saved to My bowls");
  });

  it("returns to the builder on Edit bowl", async () => {
    mount("/build", REVEALED);
    fireEvent.click(await screen.findByTestId("reveal-edit"));
    expect(screen.getByTestId("grid")).toBeTruthy();
    expect(screen.queryByTestId("reveal")).toBeNull();
  });

  it("starts over from the Reveal with an Undo toast", async () => {
    mount("/build", REVEALED);
    fireEvent.click(await screen.findByTestId("reveal-start-over"));
    expect(screen.getByTestId("grid")).toBeTruthy();
    const undo = screen.getByRole("button", { name: "Undo" });
    fireEvent.click(undo);
    expect(screen.getByTestId("reveal")).toBeTruthy();
  });

  it("opens the share sheet overlay from a share action", async () => {
    let seen: unknown = null;
    function Probe() {
      const [overlay] = useOverlay();
      useEffect(() => {
        seen = overlay;
      }, [overlay]);
      return null;
    }
    render(
      <>
        <OverlayReset />
        <Probe />
        <App initialPath="/build" initialState={REVEALED} />
      </>,
    );
    // jsdom cannot share files, so Share image opens the sheet (T36 share matrix).
    fireEvent.click(await screen.findByTestId("reveal-share-image"));
    await act(() => Promise.resolve());
    expect(seen).toBe("share");
  });

  it("lands a valid shared link on the shared Reveal", async () => {
    mount(`/s/${encode(BOWL)}`);
    expect(await screen.findByTestId("reveal")).toBeTruthy();
    expect(screen.getByTestId("reveal-eyebrow").textContent).toBe("Someone's slop bowl");
    expect(screen.getByTestId("reveal-remix")).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });

  it("opens a remixed shared bowl in the builder", async () => {
    mount(`/s/${encode(BOWL)}`);
    fireEvent.click(await screen.findByTestId("reveal-remix"));
    expect(screen.getByTestId("grid")).toBeTruthy();
  });

  it("shows the floor screen for a broken link, inside the Build page", async () => {
    mount("/s/not-a-bowl");
    const page = await screen.findByTestId("page-build");
    expect(screen.getByTestId("build-invalid")).toBeTruthy();
    expect(page.textContent).toContain("This bowl hit the floor");
    await waitFor(() => {
      expect(page.querySelector('[data-bowl="painted"] [data-layer="bowl"]')).not.toBeNull();
    });
    fireEvent.click(screen.getByTestId("build-invalid-own"));
    expect(await screen.findByTestId("grid")).toBeTruthy();
  });
});
