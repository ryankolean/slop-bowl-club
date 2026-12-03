import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OfflineBanner } from "../../src/components/OfflineBanner";
import { BuildSkeleton } from "../../src/components/SystemStates";

let root: Root | null = null;
let host: HTMLElement;

function render(node: React.ReactNode): void {
  act(() => {
    root?.render(node);
  });
}

function setOnline(on: boolean): void {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(on);
}

const banner = () => host.querySelector('[data-testid="offline-banner"]');
const OFFLINE_COPY = "You're offline. Building still works; sharing waits for a connection.";

describe("system states", () => {
  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  describe("offline banner", () => {
    it("keeps an empty polite live region while online", () => {
      setOnline(true);
      render(<OfflineBanner />);
      const region = host.querySelector('[data-testid="offline-region"]');
      expect(region?.getAttribute("role")).toBe("status");
      expect(region?.getAttribute("aria-live")).toBe("polite");
      expect(banner()).toBeNull();
    });

    it("says building still works when the browser goes offline, and hides when back", () => {
      setOnline(true);
      render(<OfflineBanner />);
      setOnline(false);
      act(() => {
        window.dispatchEvent(new Event("offline"));
      });
      expect(banner()?.textContent).toBe(OFFLINE_COPY);
      setOnline(true);
      act(() => {
        window.dispatchEvent(new Event("online"));
      });
      expect(banner()).toBeNull();
    });

    it("shows on first render when already offline", () => {
      setOnline(false);
      render(<OfflineBanner />);
      expect(banner()?.textContent).toBe(OFFLINE_COPY);
    });

    it("follows the fixture's offline flag over the browser state", () => {
      setOnline(true);
      render(<OfflineBanner offline />);
      expect(banner()).not.toBeNull();
    });
  });

  describe("build skeleton", () => {
    it("marks the page busy with a label and no spinner", () => {
      render(<BuildSkeleton />);
      const skeleton = host.querySelector('[data-testid="skeleton-build"]');
      expect(skeleton?.getAttribute("aria-busy")).toBe("true");
      expect(skeleton?.textContent).toContain("Loading the builder");
      expect(host.querySelector('[role="progressbar"]')).toBeNull();
    });

    it("paints the header, bowl zone, step rows and four card blocks", () => {
      render(<BuildSkeleton />);
      expect(host.querySelector('[data-testid="skeleton-header"]')?.textContent).toBe(
        "Slop Bowl Club",
      );
      expect(host.querySelector('[data-testid="skeleton-bowl"]')).not.toBeNull();
      expect(host.querySelectorAll('[data-testid="skeleton-row"]')).toHaveLength(2);
      expect(host.querySelectorAll('[data-testid="skeleton-card"]')).toHaveLength(4);
    });
  });
});
