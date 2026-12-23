// The video export panel (spec: Video export, "a cancellable progress ring shows during encoding";
// Empty, loading and error states). It floats over the page without trapping focus: building and
// the Reveal stay usable while the clip encodes. Esc inside it cancels or closes.
import { useEffect, useId, useRef } from "react";
import {
  cancelVideo,
  closeVideo,
  retryVideo,
  saveImageInstead,
  shareVideo,
  useVideoState,
  videoState,
  type VideoState,
} from "../../share/video/session.ts";
import styles from "./VideoProgress.module.css";

const R = 20;
const C = 2 * Math.PI * R;

export const VIDEO_PROGRESS_COPY = {
  encoding: "Making your video",
  ready: "Your video is ready",
  failed: "Video didn't work here.",
  cancel: "Cancel",
  share: "Share video",
  retry: "Retry",
  saveImage: "Save image",
  close: "Close",
} as const;

function Ring({ progress }: { progress: number }) {
  const pct = Math.round(progress * 100);
  return (
    <div
      className={styles["ring"]}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label="Video progress"
      data-testid="video-progress-ring"
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle className={styles["edge"]} cx="24" cy="24" r={R} />
        <circle className={styles["track"]} cx="24" cy="24" r={R} />
        <circle
          className={styles["fill"]}
          cx="24"
          cy="24"
          r={R}
          strokeDasharray={C}
          strokeDashoffset={C * (1 - progress)}
          transform="rotate(-90 24 24)"
        />
      </svg>
      <span className={styles["value"]} data-testid="video-progress-value">
        {pct}%
      </span>
    </div>
  );
}

type Shown = Exclude<VideoState, { kind: "idle" }>;

const TITLE: Record<Shown["kind"], string> = {
  encoding: VIDEO_PROGRESS_COPY.encoding,
  ready: VIDEO_PROGRESS_COPY.ready,
  failed: VIDEO_PROGRESS_COPY.failed,
};

function Actions({ state }: { state: Shown }) {
  const T = VIDEO_PROGRESS_COPY;
  const close = (
    <button
      type="button"
      className={styles["link"]}
      data-testid="video-progress-close"
      onClick={closeVideo}
    >
      {T.close}
    </button>
  );
  switch (state.kind) {
    case "encoding":
      return (
        <button
          type="button"
          className={`${styles["button"]} frame-pill`}
          data-testid="video-progress-cancel"
          data-focus="true"
          onClick={cancelVideo}
        >
          {T.cancel}
        </button>
      );
    case "ready":
      return (
        <>
          <button
            type="button"
            className={`${styles["button"]} frame-pill`}
            data-primary="true"
            data-testid="video-progress-share"
            data-focus="true"
            onClick={() => {
              void shareVideo();
            }}
          >
            {T.share}
          </button>
          {close}
        </>
      );
    case "failed":
      return (
        <>
          <button
            type="button"
            className={`${styles["button"]} frame-pill`}
            data-primary="true"
            data-testid="video-progress-save-image"
            data-focus="true"
            onClick={saveImageInstead}
          >
            {T.saveImage}
          </button>
          <button
            type="button"
            className={`${styles["button"]} frame-pill`}
            data-testid="video-progress-retry"
            onClick={retryVideo}
          >
            {T.retry}
          </button>
          {close}
        </>
      );
  }
}

/** Focus is nowhere in particular: on the body, or lost with a button that just unmounted. */
function focusIsFree(panel: HTMLElement | null): boolean {
  const el = document.activeElement;
  return !el || el === document.body || (panel?.contains(el) ?? false);
}

export function VideoProgress() {
  const state = useVideoState();
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  // Where focus was when the export started, so it can go back when the panel closes.
  const returnTo = useRef<HTMLElement | null>(null);
  const shown = useRef(false);
  const kind = state.kind;

  // The panel takes focus when it opens, and again when its state changes only if focus is still
  // with it: someone who went back to building is not pulled away when the clip is done. The title
  // is a live region, so the change is announced either way.
  useEffect(() => {
    if (kind === "idle") {
      const el = returnTo.current;
      returnTo.current = null;
      shown.current = false;
      if (el?.isConnected && focusIsFree(null)) el.focus({ preventScroll: true });
      return;
    }
    if (!shown.current) {
      shown.current = true;
      if (document.activeElement instanceof HTMLElement) returnTo.current = document.activeElement;
    } else if (!focusIsFree(panel.current)) return;
    panel.current
      ?.querySelector<HTMLElement>('[data-focus="true"]')
      ?.focus({ preventScroll: true });
  }, [kind]);

  // Leaving the page cancels an export in flight: nothing would be left to show its result.
  useEffect(
    () => () => {
      if (videoState().kind !== "idle") closeVideo();
    },
    [],
  );

  if (state.kind === "idle") return null;
  return (
    <div
      ref={panel}
      className={`${styles["panel"]} frame-card`}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      data-testid="video-progress"
      data-state={state.kind}
      onKeyDown={(e) => {
        // Only from inside the panel: Esc elsewhere belongs to whatever has focus there.
        if (e.key === "Escape") {
          e.stopPropagation();
          closeVideo();
        }
      }}
    >
      {state.kind === "encoding" && <Ring progress={state.progress} />}
      <p id={titleId} className={styles["title"]} aria-live="polite">
        {TITLE[state.kind]}
      </p>
      <Actions state={state} />
    </div>
  );
}
