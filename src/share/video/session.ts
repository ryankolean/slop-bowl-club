// One video export at a time, and what the progress ring shows (spec: Video export; Empty, loading
// and error states). Eager and small: the encoder itself loads through `exportVideo`.
// - Encoding: the cancellable ring.
// - Done, where files can be shared: "Share video", a fresh tap, since the share sheet needs a user
//   gesture and the one that started the export expired seconds ago. That is how the MP4 reaches
//   the iPhone camera roll.
// - Done elsewhere: it downloads (the user asked for it) and a toast says so.
// - Failed: "Save image" and "Retry". It never downloads anything unasked.
import { useSyncExternalStore } from "react";
import { toast } from "../../components/Toast/index.ts";
import type { Bowl, DerivedBowl } from "../../contracts/domain.ts";
import { getPlatform } from "../../platform/index.ts";
import { downloadCard } from "../actions.ts";
import { cardFilename } from "../links.ts";
import { exportVideo } from "./index.ts";

export type VideoJob = {
  code: string;
  bowl: Bowl;
  derived: DerivedBowl;
  /** Fixture flag (C9): behave as a browser without Web Share, like the other share actions. */
  noWebShare?: boolean;
};

export type VideoState =
  | { kind: "idle" }
  | { kind: "encoding"; progress: number }
  | { kind: "ready"; file: File }
  | { kind: "failed" };

export const VIDEO_COPY = {
  saved: "Video saved",
} as const;

const IDLE: VideoState = { kind: "idle" };
let state: VideoState = IDLE;
let job: VideoJob | null = null;
let controller: AbortController | null = null;
// A share sheet is open: a second tap would be refused and fall back to a download nobody asked for.
let sharing = false;
const listeners = new Set<() => void>();

function set(next: VideoState): void {
  state = next;
  for (const l of listeners) l();
}

export function videoState(): VideoState {
  return state;
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useVideoState(): VideoState {
  return useSyncExternalStore(subscribe, videoState, () => IDLE);
}

/** A stand-in file to ask whether video files can be shared here; the answer ignores bytes. */
export function canShareVideo(noWebShare = false): boolean {
  if (noWebShare) return false;
  return getPlatform().share.canShareFiles([new File([], "bowl.mp4", { type: "video/mp4" })]);
}

function videoName(derived: DerivedBowl, type: string): string {
  const ext = type.includes("webm") ? "webm" : "mp4";
  return cardFilename(derived.name, "story").replace(/-story\.png$/, `.${ext}`);
}

async function deliver(file: File, noWebShare: boolean): Promise<void> {
  const { share, download, analytics } = getPlatform();
  if (!noWebShare && share.canShareFiles([file])) {
    set({ kind: "ready", file });
    return;
  }
  const r = await download.save(file, file.name);
  if (r === "saved") {
    analytics.track("video_saved");
    set(IDLE);
    toast({ text: VIDEO_COPY.saved });
  } else set({ kind: "failed" });
}

/** Start exporting `next`. A second tap while one runs is ignored. */
export async function startVideo(next: VideoJob): Promise<void> {
  if (state.kind === "encoding") return;
  job = next;
  const ac = new AbortController();
  controller = ac;
  set({ kind: "encoding", progress: 0 });
  let blob: Blob;
  try {
    blob = await exportVideo(next.bowl, {
      signal: ac.signal,
      onProgress: (p) => {
        if (controller === ac && state.kind === "encoding") set({ kind: "encoding", progress: p });
      },
    });
  } catch (e) {
    if (controller !== ac) return;
    controller = null;
    if (ac.signal.aborted) set(IDLE);
    else {
      console.error("video export failed", e);
      set({ kind: "failed" });
    }
    return;
  }
  if (controller !== ac) return;
  controller = null;
  const file = new File([blob], videoName(next.derived, blob.type), { type: blob.type });
  await deliver(file, next.noWebShare === true);
}

export function cancelVideo(): void {
  controller?.abort();
  controller = null;
  set(IDLE);
}

export function retryVideo(): void {
  if (job) void startVideo(job);
}

/** The failure panel's way out: the story image instead. */
export function saveImageInstead(): void {
  const j = job;
  set(IDLE);
  if (j) void downloadCard(j, "story");
}

/** "Share video": runs inside its own tap. A failed share falls back to a download. */
export async function shareVideo(): Promise<void> {
  if (state.kind !== "ready" || !job || sharing) return;
  const { file } = state;
  const { share, download, analytics } = getPlatform();
  sharing = true;
  try {
    const r = await share.shareFiles({
      files: [file],
      title: job.derived.name,
      text: job.derived.name,
    });
    if (r === "shared") {
      analytics.track("video_saved");
      set(IDLE);
    } else if (r === "failed") {
      if ((await download.save(file, file.name)) === "saved") {
        analytics.track("video_saved");
        set(IDLE);
        toast({ text: VIDEO_COPY.saved });
      } else set({ kind: "failed" });
    }
  } finally {
    sharing = false;
  }
}

export function closeVideo(): void {
  if (state.kind === "encoding") cancelVideo();
  else set(IDLE);
}
