// T39: Chrome's install prompt is saved when it fires so My bowls can offer it later (N01 A).
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canPromptInstall,
  promptInstall,
  subscribeInstall,
  isIos,
} from "../../src/install/index.ts";

type FakePrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

function firePrompt(outcome: "accepted" | "dismissed" = "accepted"): FakePrompt {
  const e = new Event("beforeinstallprompt", { cancelable: true }) as FakePrompt;
  e.prompt = vi.fn(() => Promise.resolve());
  e.userChoice = Promise.resolve({ outcome, platform: "web" });
  window.dispatchEvent(e);
  return e;
}

afterEach(() => {
  window.dispatchEvent(new Event("appinstalled"));
});

describe("install prompt capture", () => {
  it("holds Chrome's mini-infobar back and saves the event", () => {
    expect(canPromptInstall()).toBe(false);
    const e = firePrompt();
    expect(e.defaultPrevented).toBe(true);
    expect(canPromptInstall()).toBe(true);
  });

  it("tells subscribers when a prompt arrives and when the app is installed", () => {
    const cb = vi.fn();
    const off = subscribeInstall(cb);
    firePrompt();
    window.dispatchEvent(new Event("appinstalled"));
    expect(cb).toHaveBeenCalledTimes(2);
    expect(canPromptInstall()).toBe(false);
    off();
  });

  it("shows the saved prompt once and reports the choice", async () => {
    const e = firePrompt("dismissed");
    await expect(promptInstall()).resolves.toBe("dismissed");
    expect(e.prompt).toHaveBeenCalledTimes(1);
    // A prompt can be shown only once; Chrome fires a fresh event when it allows another.
    expect(canPromptInstall()).toBe(false);
    await expect(promptInstall()).resolves.toBe("unavailable");
  });
});

describe("iPhone detection", () => {
  it("knows iPhone and iPad Safari, including iPadOS posing as a Mac", () => {
    expect(
      isIos({
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
        platform: "iPhone",
        maxTouchPoints: 5,
      }),
    ).toBe(true);
    expect(
      isIos({
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
        platform: "MacIntel",
        maxTouchPoints: 5,
      }),
    ).toBe(true);
    expect(
      isIos({
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
        platform: "MacIntel",
        maxTouchPoints: 0,
      }),
    ).toBe(false);
    expect(
      isIos({
        userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7)",
        platform: "Linux armv8l",
        maxTouchPoints: 5,
      }),
    ).toBe(false);
  });
});
