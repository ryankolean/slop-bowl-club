// When My bowls offers the install card (spec, Install and native apps; N01 A): only after a second
// saved bowl, never inside the installed app, never while "Not now" is snoozing it, and only where
// the button does something (a saved Chrome prompt, or the iPhone steps).
import { STORAGE_KEYS } from "../contracts/constants.ts";
import { getPlatform } from "../platform/index.ts";

export const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;
const MIN_SAVED = 2;
const KEY = STORAGE_KEYS.local.installSnoozeUntil;

export type InstallContext = {
  saved: number;
  standalone: boolean;
  /** ms epoch; 0 when never snoozed. */
  snoozeUntil: number;
  now: number;
  canPrompt: boolean;
  ios: boolean;
};

export function installCardVisible(c: InstallContext): boolean {
  return c.saved >= MIN_SAVED && !c.standalone && c.now >= c.snoozeUntil && (c.canPrompt || c.ios);
}

export function snoozedUntil(): number {
  const v = getPlatform().storage.get<unknown>("local", KEY);
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

export function snoozeInstall(now: number): void {
  getPlatform().storage.set("local", KEY, now + SNOOZE_MS);
}
