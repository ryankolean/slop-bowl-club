/* global window, document */
// T36 share harness: runs the real link-preview upload (src/share) in the browser on the spec's own
// Vite dev server, which proxies /img and /api to the app's Worker. The app bundle has no Turnstile
// site key in local and CI builds, so it never uploads; here the upload runs with Cloudflare's
// always-pass test site key, and the spec serves a fake Turnstile script.
import { ART_VERSION } from "/src/art/version.ts";
import { browserUploadDeps } from "/src/share/index.ts";
import { createTurnstile } from "/src/share/turnstile.ts";
import { uploadPreview } from "/src/share/upload.ts";
import { ARCHETYPES } from "/src/data/archetypes.ts";
import { encode } from "/src/lib/codec.ts";
import { deriveBowl } from "/src/lib/derive.ts";

const TEST_SITE_KEY = "1x00000000000000000000BB";

window.shareHarness = {
  version: ART_VERSION,
  archetype: ARCHETYPES[0].bowl,
  code: (bowl) => encode(bowl),
  upload(bowl) {
    const turnstile = createTurnstile({ document, win: window, siteKey: TEST_SITE_KEY });
    const deps = { ...browserUploadDeps(), token: (a, c) => turnstile.token(a, c) };
    return uploadPreview(encode(bowl), bowl, deriveBowl(bowl), deps);
  },
};
window.shareHarnessReady = true;
