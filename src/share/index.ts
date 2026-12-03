// Contract C9 share entry points: safe-fake stub. Ownership passes to T36, which renders and uploads
// the link preview and runs the invisible Turnstile widget, then deletes __STUB__. The Reveal (T28)
// and the builder (T30) call these from day one; the stub does nothing.
import type { Bowl, DerivedBowl } from "../contracts/domain.ts";

export const __STUB__ = true;

/** Called by the Reveal on mount: renders the 1200x630 preview and uploads it once, in idle time. */
export const schedulePreviewUpload: (code: string, bowl: Bowl, derived: DerivedBowl) => void = () =>
  undefined;

/** A single-use Turnstile token for `action` bound to `cdata`, or null when unavailable. */
export const getTurnstileToken: (action: string, cdata: string) => Promise<string | null> = () =>
  Promise.resolve(null);
