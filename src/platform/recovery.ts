// Recovery for a tab left open across a release (T21c). Page files carry a content hash, so after a
// deploy the ones this tab knows are gone and the site answers their addresses with index.html. One
// reload fetches the new release. The guard lives in raw sessionStorage, not the storage adapter:
// the adapter falls back to memory, which a reload wipes, and a forgotten guard is a reload loop.
import { STORAGE_KEYS } from "../contracts/constants.ts";
import type { StorageAdapter } from "./types.ts";

/** Set while a reload is being tried; a page file that loads clears it. The About page lists it. */
export const RELOADED_KEY = "sbc:v1:reloaded";

const ANSWER_MS = 4000;

/** A page's own file did not load, as opposed to a page that loaded and then broke. */
export class PageLoadError extends Error {
  constructor(cause: unknown) {
    super("A page file failed to load", { cause });
    this.name = "PageLoadError";
  }
}

/**
 * Takes the one automatic reload. False when it was already used, when nothing would remember it,
 * or when the bowl being built is only in memory and the reload would drop it.
 */
export function claimReload(storage: StorageAdapter): boolean {
  try {
    const session = window.sessionStorage;
    if (session.getItem(RELOADED_KEY) !== null) return false;
    const { draft } = STORAGE_KEYS.session;
    const bowl = JSON.stringify(storage.get<unknown>("session", draft));
    if (bowl !== (session.getItem(draft) ?? "null")) return false;
    session.setItem(RELOADED_KEY, "true");
    return session.getItem(RELOADED_KEY) !== null;
  } catch {
    return false;
  }
}

/** Gives the reload back, so a later release in the same tab can recover too. */
export function releaseReload(): void {
  try {
    window.sessionStorage.removeItem(RELOADED_KEY);
  } catch {
    // Blocked storage never held a guard.
  }
}

/** Whether the site can be reached: reloading without it swaps the app for a browser error page. */
export async function siteAnswers(): Promise<boolean> {
  if (!navigator.onLine) return false;
  try {
    const signal = AbortSignal.timeout(ANSWER_MS);
    return (await fetch("/", { method: "HEAD", cache: "no-store", signal })).ok;
  } catch {
    return false;
  }
}

export function reloadPage(): void {
  window.location.reload();
}
