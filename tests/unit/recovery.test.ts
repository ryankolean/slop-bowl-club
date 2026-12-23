// T21c: the guard that lets a tab reload itself once when a page file is gone after a release.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_KEYS } from "../../src/contracts/constants.ts";
import {
  RELOADED_KEY,
  claimReload,
  releaseReload,
  siteAnswers,
} from "../../src/platform/recovery.ts";
import { createStorage } from "../../src/platform/storage.ts";

const DRAFT = STORAGE_KEYS.session.draft;

function blockSessionStorage(): () => void {
  const desc = Object.getOwnPropertyDescriptor(window, "sessionStorage");
  Object.defineProperty(window, "sessionStorage", {
    configurable: true,
    get() {
      throw new DOMException("Access is denied.", "SecurityError");
    },
  });
  return () => {
    if (desc) Object.defineProperty(window, "sessionStorage", desc);
    else Reflect.deleteProperty(window, "sessionStorage");
  };
}

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("reload guard", () => {
  it("allows one reload, then refuses until a page loads", () => {
    const storage = createStorage();
    expect(claimReload(storage)).toBe(true);
    // A new page load has a new adapter; only what sessionStorage kept counts.
    expect(claimReload(createStorage())).toBe(false);
    releaseReload();
    expect(sessionStorage.getItem(RELOADED_KEY)).toBeNull();
    expect(claimReload(storage)).toBe(true);
  });

  it("refuses when reading sessionStorage throws, since nothing would stop a loop", () => {
    const restore = blockSessionStorage();
    try {
      expect(claimReload(createStorage())).toBe(false);
      expect(() => {
        releaseReload();
      }).not.toThrow();
    } finally {
      restore();
    }
  });

  it("refuses when the guard cannot be written", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Full.", "QuotaExceededError");
    });
    expect(claimReload(createStorage())).toBe(false);
  });

  it("refuses when the bowl lives only in memory, so a reload never drops it", () => {
    const storage = createStorage();
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Full.", "QuotaExceededError");
    });
    storage.set("session", DRAFT, { base: [] });
    setItem.mockRestore();
    expect(claimReload(storage)).toBe(false);
    expect(sessionStorage.getItem(RELOADED_KEY)).toBeNull();
  });

  it("allows the reload when the bowl is stored", () => {
    const storage = createStorage();
    storage.set("session", DRAFT, { base: [{ id: "rice-jasmine", portion: "regular" }] });
    expect(claimReload(storage)).toBe(true);
  });
});

describe("site check", () => {
  it("says no without a request when the browser is offline", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    expect(await siteAnswers()).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("says no when the request fails or the site answers an error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    expect(await siteAnswers()).toBe(false);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    expect(await siteAnswers()).toBe(false);
  });

  it("says yes when the site answers", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 200 })));
    expect(await siteAnswers()).toBe(true);
  });
});
