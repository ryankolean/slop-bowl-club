// The share sheet (spec: Sharing > Share actions; W20 C "no Web Share"). Where files cannot be
// shared, Share image opens this instead: the link, Copy link, the square and story downloads, and
// Save video where video export works. A bottom sheet on phones and tablets, a popover by the
// button that opened it on desktop, both from the T21a primitives (focus trap, Esc, scrim, Back).
import { useId, useMemo, type RefObject } from "react";
import type { ShareSheetProps } from "../../contracts/ui.ts";
import { copyLink, downloadCard } from "../../share/actions.ts";
import { shareUrl } from "../../share/links.ts";
import { canShareVideo } from "../../share/video/session.ts";
import { useLegendLayout } from "../Legend/index.ts";
import { Popover } from "../Popover/index.ts";
import { Sheet } from "../Sheet/index.ts";
import styles from "./ShareSheet.module.css";

export const SHARE_TITLE = "Share your bowl";

/** C9 props plus the control the desktop popover points at. */
export type ShareSheetComponentProps = ShareSheetProps & {
  anchor?: RefObject<HTMLElement | null>;
};

function ShareBody({ code, bowl, derived, onClose, onSaveVideo }: ShareSheetProps) {
  const url = shareUrl(code);
  const ctx = { code, bowl, derived };
  const downloadId = useId();
  return (
    <div className={styles["sheet"]} data-testid="share-sheet">
      <div className={styles["head"]}>
        <h2 className={styles["title"]}>{SHARE_TITLE}</h2>
        <button
          type="button"
          className={styles["close"]}
          data-testid="share-sheet-close"
          onClick={onClose}
        >
          Close
        </button>
      </div>
      <label className={styles["label"]}>
        <span className={styles["sr"]}>Link to this bowl</span>
        <input
          className={`${styles["link"]} frame-pill`}
          type="text"
          readOnly
          value={url}
          data-testid="share-sheet-link"
          onFocus={(e) => {
            e.currentTarget.select();
          }}
        />
      </label>
      <button
        type="button"
        className={`${styles["button"]} frame-pill`}
        data-primary="true"
        data-testid="share-sheet-copy"
        onClick={() => {
          void copyLink(code);
        }}
      >
        Copy link
      </button>
      <div role="group" aria-labelledby={downloadId} className={styles["row"]}>
        <span id={downloadId} className={styles["caption"]}>
          Download image
        </span>
        <button
          type="button"
          className={`${styles["button"]} frame-pill`}
          aria-label="Download square image"
          data-testid="share-sheet-square"
          onClick={() => {
            void downloadCard(ctx, "square");
          }}
        >
          Square
        </button>
        <button
          type="button"
          className={`${styles["button"]} frame-pill`}
          aria-label="Download story image"
          data-testid="share-sheet-story"
          onClick={() => {
            void downloadCard(ctx, "story");
          }}
        >
          Story
        </button>
      </div>
      {onSaveVideo && (
        <button
          type="button"
          className={`${styles["button"]} frame-pill`}
          data-testid="share-sheet-video"
          onClick={onSaveVideo}
        >
          {canShareVideo() ? "Share video" : "Save video"}
        </button>
      )}
    </div>
  );
}

/** Where the popover points when no control opened it (a restored overlay): Share image. */
const FALLBACK_ANCHOR = '[data-testid="reveal-share-image"]';

export function ShareSheet({ anchor, ...p }: ShareSheetComponentProps) {
  const layout = useLegendLayout();
  // A live view of the caller's anchor that falls back to Share image when it is empty. Read when
  // the popover places itself, never during render.
  const pointAt = useMemo<RefObject<HTMLElement | null>>(
    () => ({
      get current() {
        return anchor?.current ?? document.querySelector<HTMLElement>(FALLBACK_ANCHOR);
      },
      set current(_: HTMLElement | null) {
        // Read only: the Popover never writes its anchor.
      },
    }),
    [anchor],
  );
  const body = <ShareBody {...p} />;
  if (layout === "popover") {
    return (
      <Popover id="share" label={SHARE_TITLE} anchor={pointAt} open={p.open} onClose={p.onClose}>
        {body}
      </Popover>
    );
  }
  return (
    <Sheet id="share" label={SHARE_TITLE} open={p.open} onClose={p.onClose}>
      {body}
    </Sheet>
  );
}
