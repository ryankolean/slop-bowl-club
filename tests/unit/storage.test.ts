// Review Focus 2 (plan): storage unavailable or corrupt. Memory fallback, no crash, and My bowls
// keeps an entry whose code no longer decodes so the page can grey it out.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_KEYS } from "../../src/contracts/constants.ts";
import { encode, isCanonical } from "../../src/lib/codec.ts";
import { createStorage } from "../../src/platform/storage.ts";
import { listBowls, removeBowl, saveBowl } from "../../src/state/myBowls.ts";

const MY = STORAGE_KEYS.local.myBowls;

function quotaError(): DOMException {
  return new DOMException("The quota has been exceeded.", "QuotaExceededError");
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("storage backed by Web Storage", () => {
  it("writes JSON to localStorage and sessionStorage", () => {
    const s = createStorage();
    expect(s.set("local", "sbc:v1:sound", false)).toBe(true);
    expect(s.set("session", "sbc:v1:draft", { base: [] })).toBe(true);
    expect(localStorage.getItem("sbc:v1:sound")).toBe("false");
    expect(sessionStorage.getItem("sbc:v1:draft")).toBe('{"base":[]}');
    s.remove("local", "sbc:v1:sound");
    expect(localStorage.getItem("sbc:v1:sound")).toBeNull();
  });

  it("reads what another tab or an earlier visit stored", () => {
    localStorage.setItem("sbc:v1:sound", "true");
    expect(createStorage().get("local", "sbc:v1:sound")).toBe(true);
  });

  it("answers null for invalid JSON instead of throwing", () => {
    localStorage.setItem(MY, "{not json");
    expect(createStorage().get("local", MY)).toBeNull();
  });
});

describe("storage when Web Storage throws", () => {
  it("falls back to memory in private mode, where every call throws", () => {
    const fail = () => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(fail);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(fail);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(fail);
    const s = createStorage();
    expect(() => s.set("local", "k", { a: 1 })).not.toThrow();
    expect(s.get("local", "k")).toEqual({ a: 1 });
    expect(() => {
      s.remove("local", "k");
    }).not.toThrow();
    expect(s.get("local", "k")).toBeNull();
  });

  it("falls back to memory when even reading window.localStorage throws", () => {
    const desc = Object.getOwnPropertyDescriptor(window, "localStorage");
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("Access is denied.", "SecurityError");
      },
    });
    try {
      const s = createStorage();
      s.set("local", "k", 1);
      expect(s.get("local", "k")).toBe(1);
    } finally {
      if (desc) Object.defineProperty(window, "localStorage", desc);
      else Reflect.deleteProperty(window, "localStorage");
    }
  });

  it("keeps a value in memory and answers false when the quota is exceeded", () => {
    const s = createStorage();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw quotaError();
    });
    expect(s.set("local", "k", ["big"])).toBe(false);
    expect(s.get("local", "k")).toEqual(["big"]);
  });

  it("prefers the newer memory copy over an older stored value", () => {
    localStorage.setItem("k", "1");
    const s = createStorage();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw quotaError();
    });
    s.set("local", "k", 2);
    expect(s.get("local", "k")).toBe(2);
  });
});

describe("My bowls with corrupt or old storage", () => {
  const code = encode({
    base: [{ id: "rice-jasmine", portion: "regular" }],
    protein: [{ id: "chicken-breast", portion: "regular" }],
    veg: [],
    sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
  });

  it("lists nothing for invalid JSON", () => {
    localStorage.setItem(MY, "]]");
    expect(listBowls()).toEqual([]);
  });

  it.each([
    ["an object", '{"code":"abc"}'],
    ["a list of codes", '["abc","def"]'],
    ["a number", "7"],
  ])("lists nothing usable from an old shape (%s)", (_label, raw) => {
    localStorage.setItem(MY, raw);
    expect(listBowls()).toEqual([]);
  });

  it("drops malformed entries and keeps the rest", () => {
    const good = { code, name: "Spicy chicken slop", savedAt: 2 };
    localStorage.setItem(MY, JSON.stringify([good, { code: 5 }, null, "x"]));
    expect(listBowls()).toEqual([good]);
  });

  it("keeps an entry whose code no longer decodes, so My bowls can grey it", () => {
    const stale = { code: "zz-not-a-bowl", name: "Old slop", savedAt: 1 };
    localStorage.setItem(MY, JSON.stringify([stale]));
    const [entry] = listBowls();
    expect(entry).toEqual(stale);
    expect(isCanonical(entry?.code ?? "")).toBe(false);
  });

  it("saves newest first, replaces a repeat code and removes by code", () => {
    vi.spyOn(Date, "now").mockReturnValueOnce(10).mockReturnValueOnce(20).mockReturnValueOnce(30);
    saveBowl(code, "First");
    saveBowl("other", "Second");
    saveBowl(code, "Renamed");
    expect(listBowls().map((b) => [b.code, b.name, b.savedAt])).toEqual([
      [code, "Renamed", 30],
      ["other", "Second", 20],
    ]);
    removeBowl(code);
    expect(listBowls().map((b) => b.code)).toEqual(["other"]);
  });

  it("does not crash saving when storage is full", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw quotaError();
    });
    expect(() => {
      saveBowl(code, "Full");
    }).not.toThrow();
  });
});
