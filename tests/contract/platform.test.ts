// Contract C10 (docs/factory/contracts.md, "C10. Platform adapters"). Runs in Node, where no DOM
// API exists, so it pins what every adapter must do without one: never throw, answer with a value
// from its declared set, and (storage) fall back to memory. The Wave 1 stubs are those safe fakes.
import { describe, expect, expectTypeOf, it } from "vitest";
import { EVENT_NAMES } from "../../src/contracts/constants.ts";
import type { SoundName } from "../../src/contracts/domain.ts";
import { getPlatform } from "../../src/platform/index.ts";
import type { Platform } from "../../src/platform/types.ts";
import { createWebPlatform } from "../../src/platform/web.ts";

const METHODS = {
  storage: ["get", "set", "remove"],
  share: ["canShareFiles", "shareFiles", "shareLink"],
  download: ["save"],
  haptics: ["tap"],
  audio: ["unlock", "play", "muted", "setMuted"],
  history: ["push", "pop", "replaceStep", "standalone"],
  analytics: ["track"],
} as const satisfies { [K in keyof Platform]: readonly (keyof Platform[K])[] };

const SOUNDS: SoundName[] = [
  "plop",
  "thud",
  "rustle",
  "squelch",
  "drizzle",
  "pop",
  "stamp",
  "slam",
  "error",
];

describe("C10 platform wiring", () => {
  it("returns one shared platform with every adapter", () => {
    const p = getPlatform();
    expect(getPlatform()).toBe(p);
    expectTypeOf(p).toEqualTypeOf<Platform>();
    for (const [name, methods] of Object.entries(METHODS)) {
      const adapter = p[name as keyof Platform] as unknown as Record<string, unknown>;
      for (const m of methods) expect(typeof adapter[m], `${name}.${m}`).toBe("function");
    }
    expect(Object.keys(p).sort()).toEqual(Object.keys(METHODS).sort());
  });

  it("builds independent platforms from the web wiring", () => {
    const a = createWebPlatform();
    const b = createWebPlatform();
    a.storage.set("local", "k", 1);
    expect(b.storage.get("local", "k")).toBeNull();
  });
});

describe("C10 storage", () => {
  it("round-trips JSON values per area and key", () => {
    const { storage } = createWebPlatform();
    expect(storage.get("local", "sbc:v1:sound")).toBeNull();
    expect(storage.set("local", "sbc:v1:sound", false)).toBe(true);
    expect(storage.set("session", "sbc:v1:draft", { base: ["rice"] })).toBe(true);
    expect(storage.get<boolean>("local", "sbc:v1:sound")).toBe(false);
    expect(storage.get("session", "sbc:v1:draft")).toEqual({ base: ["rice"] });
    expect(storage.get("local", "sbc:v1:draft")).toBeNull();
    expect(storage.get("session", "sbc:v1:sound")).toBeNull();
  });

  it("stores a copy, not a live reference", () => {
    const { storage } = createWebPlatform();
    const value = { names: ["a"] };
    storage.set("local", "k", value);
    value.names.push("b");
    const read = storage.get<{ names: string[] }>("local", "k");
    expect(read).toEqual({ names: ["a"] });
    read?.names.push("c");
    expect(storage.get("local", "k")).toEqual({ names: ["a"] });
  });

  it("overwrites and removes keys, and removing a missing key is fine", () => {
    const { storage } = createWebPlatform();
    storage.set("local", "k", 1);
    storage.set("local", "k", 2);
    expect(storage.get("local", "k")).toBe(2);
    storage.remove("local", "k");
    expect(storage.get("local", "k")).toBeNull();
    expect(() => {
      storage.remove("session", "never-set");
    }).not.toThrow();
  });

  it("reports false instead of throwing for a value it cannot store", () => {
    const { storage } = createWebPlatform();
    const loop: Record<string, unknown> = {};
    loop["self"] = loop;
    expect(storage.set("local", "loop", loop)).toBe(false);
    expect(storage.get("local", "loop")).toBeNull();
  });
});

describe("C10 adapters without a DOM never throw", () => {
  it("share answers with a declared outcome", async () => {
    const { share } = createWebPlatform();
    expect(typeof share.canShareFiles([])).toBe("boolean");
    expect(["shared", "cancelled", "failed"]).toContain(
      await share.shareFiles({ files: [], title: "Bowl", text: "Look" }),
    );
    expect(["shared", "copied", "cancelled", "failed"]).toContain(
      await share.shareLink({ title: "Bowl", url: "https://example.test/s/abc" }),
    );
  });

  it("download answers saved or failed", async () => {
    const { download } = createWebPlatform();
    expect(["saved", "failed"]).toContain(await download.save(new Blob(["x"]), "bowl.jpg"));
  });

  it("haptics and analytics accept any number of calls", () => {
    const { haptics, analytics } = createWebPlatform();
    expect(() => {
      for (let i = 0; i < 25; i++) {
        haptics.tap();
        for (const name of EVENT_NAMES.client) analytics.track(name);
      }
    }).not.toThrow();
  });

  it("audio unlocks, plays every sound and remembers mute", async () => {
    const { audio } = createWebPlatform();
    await expect(audio.unlock()).resolves.toBeUndefined();
    expect(() => {
      for (const s of SOUNDS) audio.play(s);
    }).not.toThrow();
    audio.setMuted(true);
    expect(audio.muted()).toBe(true);
    audio.setMuted(false);
    expect(audio.muted()).toBe(false);
  });

  it("history pushes, pops and replaces steps", () => {
    const { history } = createWebPlatform();
    expect(typeof history.standalone()).toBe("boolean");
    expect(() => {
      history.pop();
      history.push("sheet", () => undefined);
      history.push("reveal", () => undefined);
      history.replaceStep("veg");
      history.pop();
      history.pop();
      history.pop();
    }).not.toThrow();
  });
});
