// Contract C10 web wiring. Only joins the adapters; it does not change after Wave 1. Each adapter
// module keeps its create* export when its implementer replaces the stub.
import { createAnalytics } from "./analytics.ts";
import { createAudio } from "./audio.ts";
import { createDownload } from "./download.ts";
import { createHaptics } from "./haptics.ts";
import { createHistory } from "./history.ts";
import { createShare } from "./share.ts";
import { createStorage } from "./storage.ts";
import type { Platform } from "./types.ts";

export function createWebPlatform(): Platform {
  return {
    storage: createStorage(),
    share: createShare(),
    download: createDownload(),
    haptics: createHaptics(),
    audio: createAudio(),
    history: createHistory(),
    analytics: createAnalytics(),
  };
}
