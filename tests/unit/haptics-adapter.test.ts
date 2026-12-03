import { describe, expect, it, vi } from "vitest";
import { createHaptics } from "../../src/platform/haptics.ts";

describe("haptics adapter", () => {
  it("vibrates for 10 ms where navigator.vibrate exists", () => {
    const nav = { vibrate: vi.fn(() => true) };
    createHaptics({ navigator: nav }).tap();
    expect(nav.vibrate).toHaveBeenCalledWith(10);
    // Called as a method: an unbound navigator.vibrate throws "Illegal invocation".
    expect(nav.vibrate.mock.contexts[0]).toBe(nav);
  });

  it("does nothing where vibration is missing or refused", () => {
    const throwing = {
      vibrate: () => {
        throw new Error("blocked");
      },
    };
    for (const env of [{}, { navigator: {} }, { navigator: throwing }]) {
      expect(() => {
        createHaptics(env).tap();
      }).not.toThrow();
    }
  });
});
