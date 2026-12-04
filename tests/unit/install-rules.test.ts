// T39: when My bowls shows the install card (spec, Install and native apps; N01 A).
import { beforeEach, describe, expect, it } from "vitest";
import { STORAGE_KEYS } from "../../src/contracts/constants.ts";
import {
  SNOOZE_MS,
  installCardVisible,
  snoozeInstall,
  snoozedUntil,
  type InstallContext,
} from "../../src/install/rules.ts";

const NOW = Date.UTC(2026, 5, 1);
const ready: InstallContext = {
  saved: 2,
  standalone: false,
  snoozeUntil: 0,
  now: NOW,
  canPrompt: true,
  ios: false,
};

describe("install card visibility", () => {
  it("shows once a second bowl is saved and there is a way to install", () => {
    expect(installCardVisible(ready)).toBe(true);
    expect(installCardVisible({ ...ready, saved: 5 })).toBe(true);
  });

  it("never shows before the second saved bowl (never on first visit)", () => {
    expect(installCardVisible({ ...ready, saved: 0 })).toBe(false);
    expect(installCardVisible({ ...ready, saved: 1 })).toBe(false);
  });

  it("never shows inside the installed app", () => {
    expect(installCardVisible({ ...ready, standalone: true })).toBe(false);
  });

  it("stays hidden while Not now is snoozing it", () => {
    expect(installCardVisible({ ...ready, snoozeUntil: NOW + 1 })).toBe(false);
    expect(installCardVisible({ ...ready, snoozeUntil: NOW })).toBe(true);
  });

  it("shows on iPhone without a saved prompt, and nowhere else without one", () => {
    expect(installCardVisible({ ...ready, canPrompt: false, ios: true })).toBe(true);
    expect(installCardVisible({ ...ready, canPrompt: false, ios: false })).toBe(false);
  });
});

describe("Not now snooze", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("hides the card for 30 days", () => {
    expect(SNOOZE_MS).toBe(30 * 24 * 60 * 60 * 1000);
    expect(snoozedUntil()).toBe(0);
    snoozeInstall(NOW);
    expect(snoozedUntil()).toBe(NOW + SNOOZE_MS);
    expect(localStorage.getItem(STORAGE_KEYS.local.installSnoozeUntil)).toBe(
      String(NOW + SNOOZE_MS),
    );
  });

  it("reads a corrupt snooze value as no snooze", () => {
    localStorage.setItem(STORAGE_KEYS.local.installSnoozeUntil, '"soon"');
    expect(snoozedUntil()).toBe(0);
    localStorage.setItem(STORAGE_KEYS.local.installSnoozeUntil, "{not json");
    expect(snoozedUntil()).toBe(0);
  });
});
