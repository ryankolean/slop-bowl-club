// Contract C9 share entry points (T36). The Reveal calls schedulePreviewUpload on mount: in idle
// time after its intro and after any shared-link replay (T36a) it renders the image cards (held as Blobs for the share actions) and runs
// the link-preview upload. The upload runs only where a Turnstile site key is configured (preview
// and production builds, or a local build with VITE_TURNSTILE_SITE_KEY set): without one the PUT
// could never pass, and the HEAD's expected 404 would only add noise to the console.
import { renderCard } from "../art/export/card.ts";
import { canvasBlob } from "../art/export/raster.ts";
import { ART_VERSION } from "../art/version.ts";
import { TURNSTILE_SITE_KEY } from "../contracts/constants.ts";
import type { Bowl, DerivedBowl } from "../contracts/domain.ts";
import { afterReplay } from "../motion/registry.ts";
import { getPlatform } from "../platform/index.ts";
import { warmCards } from "./cards.ts";
import { createTurnstile, type TurnstileClient } from "./turnstile.ts";
import { uploadPreview, type UploadDeps } from "./upload.ts";

/** After the Reveal's intro (about 0.75 s), so the export never competes with its first frames. */
export const AFTER_INTRO_MS = 1200;

/** A JPEG decoded and encoded again at `quality` (the one retry for a preview over the cap). */
export async function reencodeJpeg(jpeg: Blob, quality: number): Promise<Blob> {
  const bitmap = await createImageBitmap(jpeg);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvasBlob(canvas, "image/jpeg", quality);
}

let turnstile: TurnstileClient | undefined;

function turnstileClient(): TurnstileClient {
  turnstile ??= createTurnstile({
    document,
    win: window as unknown as Parameters<typeof createTurnstile>[0]["win"],
    siteKey: TURNSTILE_SITE_KEY,
  });
  return turnstile;
}

/** A single-use Turnstile token for `action` bound to `cdata`, or null when unavailable. */
export function getTurnstileToken(action: string, cdata: string): Promise<string | null> {
  if (typeof document === "undefined") return Promise.resolve(null);
  return turnstileClient().token(action, cdata);
}

export function browserUploadDeps(): UploadDeps {
  return {
    fetch: (input, init) => fetch(input, init),
    storage: getPlatform().storage,
    artVersion: ART_VERSION,
    render: (bowl, derived) => renderCard("preview", bowl, derived),
    reencode: reencodeJpeg,
    token: (action, cdata) => getTurnstileToken(action, cdata),
    online: () => navigator.onLine,
    waitOnline: () =>
      new Promise<void>((resolve) => {
        window.addEventListener(
          "online",
          () => {
            resolve();
          },
          { once: true },
        );
      }),
  };
}

let latest: string | null = null;

function whenIdle(run: () => void): void {
  setTimeout(() => {
    // The card render fetches and decodes every bowl photo: never during the replay (up to 4 s,
    // well past the intro), whose frames it would stall (T47 finding 1).
    afterReplay(() => {
      // Safari has no requestIdleCallback.
      if (typeof requestIdleCallback === "function") requestIdleCallback(run, { timeout: 2000 });
      else run();
    });
  }, AFTER_INTRO_MS);
}

/**
 * Called by the Reveal on mount: renders the cards and uploads the 1200x630 preview once, in idle
 * time after the intro and after any replay.
 */
export function schedulePreviewUpload(code: string, bowl: Bowl, derived: DerivedBowl): void {
  if (typeof window === "undefined") return;
  latest = code;
  whenIdle(() => {
    // A Reveal that was replaced before its idle turn came: the newer one does the work.
    if (latest !== code) return;
    void warmCards(code, bowl, derived).then(() => {
      if (!TURNSTILE_SITE_KEY) return;
      return uploadPreview(code, bowl, derived, browserUploadDeps());
    });
  });
}
