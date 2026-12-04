// The share matrix (spec: Sharing > Share actions; Empty, loading and error states; W20 C and D).
// - Share image: where files can be shared, the story PNG with the name and link as text; anywhere
//   else (most desktops) the share sheet opens instead.
// - Share link: Web Share where it exists, else the clipboard with a toast.
// - Download: the share sheet, which offers the square and the story.
// - Save video: the video export when it exists (T45); until then a short toast.
// A cancelled share does nothing. Failures get a toast with a short, plain reason.
import { toast } from "../components/Toast/index.ts";
import type { Bowl, DerivedBowl } from "../contracts/domain.ts";
import { getClipboard } from "../platform/clipboard.ts";
import { getPlatform } from "../platform/index.ts";
import { card, readyCard, type ImageCard } from "./cards.ts";
import { cardFilename, shareUrl } from "./links.ts";
import { exportVideo } from "./video/index.ts";

export type ShareActionKind = "image" | "link" | "download" | "video";

export type ShareContext = {
  code: string;
  bowl: Bowl;
  derived: DerivedBowl;
  /** Fixture flag (C9): behave as a browser without Web Share. */
  noWebShare?: boolean;
  openSheet: () => void;
  /** Present only where video export works (T45). */
  saveVideo?: (() => void) | undefined;
};

export const COPY = {
  linkCopied: "Link copied",
  copyFailed: "Couldn't copy. Press and hold the link instead.",
  shareFailed: "Couldn't share that. Try again.",
  imageFailed: "Couldn't make the image. Try again.",
  saved: "Image saved",
  saveFailed: "Couldn't save the image. Try again.",
  noVideo: "Video isn't ready on this browser yet. Try Share image.",
  videoFailed: "Video didn't work here. Try Share image.",
} as const;

function png(blob: Blob, name: string): File {
  return new File([blob], name, { type: "image/png" });
}

async function shareImage(ctx: ShareContext): Promise<void> {
  const { share, analytics } = getPlatform();
  if (ctx.noWebShare) {
    ctx.openSheet();
    return;
  }
  const name = cardFilename(ctx.derived.name, "story");
  // Ready Blob: share synchronously inside the tap, which Safari requires.
  const ready = readyCard(ctx.code, "story");
  // Without one yet, ask with a stand-in file: whether files can be shared does not depend on bytes.
  if (!share.canShareFiles([png(ready ?? new Blob([]), name)])) {
    ctx.openSheet();
    return;
  }
  let blob = ready;
  if (!blob) {
    try {
      blob = await card(ctx.code, ctx.bowl, ctx.derived, "story");
    } catch {
      toast({ text: COPY.imageFailed });
      return;
    }
  }
  const url = shareUrl(ctx.code);
  const r = await share.shareFiles({
    files: [png(blob, name)],
    title: ctx.derived.name,
    text: `${ctx.derived.name} ${url}`,
  });
  if (r === "shared") analytics.track("share_image");
  // A share that lost the tap (the card took too long) still has the sheet's downloads.
  else if (r === "failed") ctx.openSheet();
}

/** Copy link (the sheet's primary): always the clipboard, never the share sheet. */
export async function copyLink(code: string): Promise<boolean> {
  const ok = await getClipboard().copyText(shareUrl(code));
  toast({ text: ok ? COPY.linkCopied : COPY.copyFailed });
  if (ok) getPlatform().analytics.track("share_link");
  return ok;
}

async function shareLink(ctx: ShareContext): Promise<void> {
  if (ctx.noWebShare) {
    await copyLink(ctx.code);
    return;
  }
  const { share, analytics } = getPlatform();
  const r = await share.shareLink({ title: ctx.derived.name, url: shareUrl(ctx.code) });
  if (r === "shared" || r === "copied") analytics.track("share_link");
  if (r === "copied") toast({ text: COPY.linkCopied });
  if (r === "failed") toast({ text: COPY.copyFailed, hold: "long" });
}

/** Download square or story (the sheet's buttons). */
export async function downloadCard(
  ctx: Pick<ShareContext, "code" | "bowl" | "derived">,
  kind: ImageCard,
): Promise<void> {
  let blob: Blob;
  try {
    blob = await card(ctx.code, ctx.bowl, ctx.derived, kind);
  } catch {
    toast({ text: COPY.imageFailed });
    return;
  }
  const r = await getPlatform().download.save(blob, cardFilename(ctx.derived.name, kind));
  if (r === "saved") {
    getPlatform().analytics.track("image_saved");
    toast({ text: COPY.saved });
  } else toast({ text: COPY.saveFailed });
}

/**
 * Save video (spec: Video export): where files can be shared the MP4 goes to the share sheet (the
 * way to the iPhone camera roll), else it downloads. T45 adds the progress ring around this.
 */
export async function saveVideo(
  ctx: Pick<ShareContext, "bowl" | "derived">,
  opts: { onProgress(p: number): void; signal: AbortSignal },
): Promise<void> {
  let blob: Blob;
  try {
    blob = await exportVideo(ctx.bowl, opts);
  } catch {
    if (!opts.signal.aborted) toast({ text: COPY.videoFailed });
    return;
  }
  const ext = blob.type.includes("webm") ? "webm" : "mp4";
  const name = cardFilename(ctx.derived.name, "story").replace(/-story\.png$/, `.${ext}`);
  const file = new File([blob], name, { type: blob.type });
  const { share, download, analytics } = getPlatform();
  const r = share.canShareFiles([file])
    ? await share.shareFiles({ files: [file], title: ctx.derived.name, text: ctx.derived.name })
    : await download.save(blob, name);
  if (r === "shared" || r === "saved") analytics.track("video_saved");
  else if (r === "failed") toast({ text: COPY.videoFailed });
}

export async function runShareAction(kind: ShareActionKind, ctx: ShareContext): Promise<void> {
  switch (kind) {
    case "image":
      return shareImage(ctx);
    case "link":
      return shareLink(ctx);
    case "download":
      ctx.openSheet();
      return;
    case "video":
      if (ctx.saveVideo) ctx.saveVideo();
      else toast({ text: COPY.noVideo });
      return;
  }
}
