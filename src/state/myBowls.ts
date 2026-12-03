// My bowls (C5): sbc:v1:myBowls in localStorage, newest first. Stored data may be corrupt or an old
// shape, so reads keep only well-formed entries. An entry whose code no longer decodes is kept:
// My bowls greys it out ("Can't rebuild this one") rather than losing it silently.
import { STORAGE_KEYS } from "../contracts/constants.ts";
import type { SavedBowl } from "../contracts/domain.ts";
import { getPlatform } from "../platform/index.ts";

const KEY = STORAGE_KEYS.local.myBowls;

function isSavedBowl(x: unknown): x is SavedBowl {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o["code"] === "string" &&
    typeof o["name"] === "string" &&
    typeof o["savedAt"] === "number" &&
    Number.isFinite(o["savedAt"])
  );
}

export function listBowls(): SavedBowl[] {
  const raw = getPlatform().storage.get<unknown>("local", KEY);
  if (!Array.isArray(raw)) return [];
  return raw.filter(isSavedBowl).map(({ code, name, savedAt }) => ({ code, name, savedAt }));
}

export function saveBowl(code: string, name: string): void {
  const rest = listBowls().filter((b) => b.code !== code);
  getPlatform().storage.set("local", KEY, [{ code, name, savedAt: Date.now() }, ...rest]);
}

export function removeBowl(code: string): void {
  const next = listBowls().filter((b) => b.code !== code);
  getPlatform().storage.set("local", KEY, next);
}
