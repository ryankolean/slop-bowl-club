// C9 video export entry (spec: Sharing > Video export; T20 spike, docs/spikes/video.md).
// This module stays tiny and eager: it only feature-detects. The encoder (mediabunny, the frame
// drawing and the I420 conversion) lives in ./encode.ts and loads on the first export, so it never
// counts against the initial JS budget.
//
// Feature detection: WebCodecs must encode H.264 at 1080x1920. MediaRecorder is not a fallback (the
// spike found it real time, variable frame rate, full range and dropping most frames on a slow
// phone), so where WebCodecs cannot do it, Save video is hidden and Save image stays.
import { useSyncExternalStore } from "react";
import type { Bowl } from "../../contracts/domain.ts";

export const VIDEO = { width: 1080, height: 1920, fps: 30 } as const;

// High, Main, then Baseline at level 4.0, which fits 1080x1920 at 30 fps. mediabunny picks the exact
// profile at encode time; any one of these passing means the browser has an H.264 encoder.
const AVC_PROBES = ["avc1.640028", "avc1.4d0028", "avc1.424028"] as const;

type Probe = "pending" | "yes" | "no";
let probe: Probe = "pending";
const listeners = new Set<() => void>();

function hasWebCodecs(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.VideoEncoder === "function" &&
    typeof window.VideoFrame === "function" &&
    typeof window.VideoEncoder.isConfigSupported === "function"
  );
}

async function supportsAvc(): Promise<boolean> {
  for (const codec of AVC_PROBES) {
    try {
      const r = await VideoEncoder.isConfigSupported({
        codec,
        width: VIDEO.width,
        height: VIDEO.height,
        bitrate: 8_000_000,
        framerate: VIDEO.fps,
      });
      if (r.supported === true) return true;
    } catch {
      // A codec string the browser does not know: try the next one.
    }
  }
  return false;
}

function settle(result: Probe): void {
  probe = result;
  for (const l of listeners) l();
}

function runProbe(): void {
  supportsAvc().then(
    (ok) => {
      settle(ok ? "yes" : "no");
    },
    () => {
      settle("no");
    },
  );
}

// The probe waits for the first frame and then an idle slot (T21b). This module loads with the
// Build chunk, before React renders, and `isConfigSupported` cost about 65 ms of main thread on a
// mid-range phone there, delaying a shared link's first paint. Save video stays hidden while the
// probe is pending, exactly as before.
const IDLE_TIMEOUT_MS = 2000;

if (hasWebCodecs()) {
  requestAnimationFrame(() => {
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(runProbe, { timeout: IDLE_TIMEOUT_MS });
    } else {
      setTimeout(runProbe, 0);
    }
  });
} else {
  probe = "no";
}

/** Whether this browser can export the video. False until the encoder probe answers. */
export function canExportVideo(): boolean {
  return probe === "yes";
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** `canExportVideo()` for components: re-renders once the probe answers. */
export function useCanExportVideo(): boolean {
  return useSyncExternalStore(subscribe, canExportVideo, () => false);
}

/**
 * Render the bowl's build as a 1080x1920, 30 fps H.264 MP4 (spec: Video export): a 0.5 s hook frame,
 * the master replay, then a 1.5 s end card. `onProgress` gets 0 to 1. Aborting `signal` rejects with
 * an AbortError and frees everything.
 */
export const exportVideo = async (
  bowl: Bowl,
  opts: { onProgress(p: number): void; signal: AbortSignal },
): Promise<Blob> => {
  if (!canExportVideo()) throw new Error("exportVideo: this browser cannot encode H.264");
  const { encodeVideo } = await import("./encode.ts");
  return encodeVideo(bowl, opts);
};
