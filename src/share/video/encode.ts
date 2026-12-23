// The video encoder (spec: Video export; T20 spike recommendation). Lazy: only `exportVideo` in
// ./index.ts imports it, dynamically, so mediabunny and the frame code are their own chunk.
//
// Path: mount the export copy (data-URI photos), build the C7 master replay on it (buildReplay, the
// registry-free masterReplay) and pause it, then
// for each planned frame seek the timeline, draw the frame on a 1080x1920 canvas (./draw.ts), read
// it back as BT.709 limited-range I420 and hand it to WebCodecs H.264 through mediabunny's MP4
// muxer (fast start). The end card is the story card (T35) on ink, so the clip ends on the image
// people already share.
import {
  BufferTarget,
  Mp4OutputFormat,
  Output,
  Quality,
  VideoSample,
  VideoSampleSource,
} from "mediabunny";
import { renderCard, wrap } from "../../art/export/card.ts";
import { mountExportBowl } from "../../art/export/dom.ts";
import { inlineImages } from "../../art/export/images.ts";
import { bowlImageSrcs, renderBowlSvg } from "../../art/export/svg.ts";
import type { Bowl } from "../../contracts/domain.ts";
import { deriveBowl } from "../../lib/derive.ts";
import { buildReplay } from "../../motion/replay.ts";
import type { Timeline } from "../../motion/types.ts";
import { COLOR, FONT } from "../../styles/tokens.ts";
import { FrameDrawer, loadImages, type Box } from "./draw.ts";
import { i420Size, rgbaToI420 } from "./i420.ts";
import { VIDEO } from "./index.ts";
import { framePlan, type Frame } from "./plan.ts";

const { width: W, height: H, fps: FPS } = VIDEO;
/** Export copy size in pixels: its viewBox, since frames draw it at their own scale. */
const VIEW_SIZE = 1000;
/** The story card's bowl box, so the replay lands exactly where the end card shows the bowl. */
const BOWL_BOX: Box = { x: 72, y: 96, w: 936, h: 936 };
const NAME = { x: 72, y: 1180, w: 936, size: 84, lines: 3 } as const;
const LIMITED = {
  primaries: "bt709",
  transfer: "bt709",
  matrix: "bt709",
  fullRange: false,
} as const;
/** Share of the progress ring spent before the first frame (assets, fonts, end card). */
const PREP = 0.08;

function abortError(): DOMException {
  return new DOMException("Video export cancelled", "AbortError");
}

/** Lets the progress ring paint and a Cancel tap land between frames. */
function yieldToPage(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function drawName(ctx: CanvasRenderingContext2D, name: string): void {
  ctx.fillStyle = COLOR.ink;
  ctx.font = `800 ${String(NAME.size)}px ${FONT.display}`;
  ctx.textBaseline = "alphabetic";
  let y = NAME.y;
  for (const line of wrap(ctx, name.split(/\s+/).filter(Boolean), " ", NAME.w, NAME.lines)) {
    ctx.fillText(line, NAME.x, y);
    y += NAME.size * 1.1;
  }
}

async function decodeBlob(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Puts the replay where frame `f` shows it; the hook and the hold show the finished bowl. GSAP's
 * callbacks run: one of them moves the sauce bottle along the line it draws.
 */
export function seekFrame(tl: Timeline, f: Frame): void {
  if (f.kind === "replay") tl.time(f.time);
  else tl.progress(1);
}

export async function encodeVideo(
  bowl: Bowl,
  opts: { onProgress(p: number): void; signal: AbortSignal },
): Promise<Blob> {
  const { signal } = opts;
  const onProgress = (p: number) => {
    opts.onProgress(p);
  };
  const check = () => {
    if (signal.aborted) throw abortError();
  };
  check();
  onProgress(0);
  const derived = deriveBowl(bowl);
  // The end card first: it also waits for the site font, which the hook frame's name needs. It is
  // the story card on ink (brand guide, section 9).
  const [endBlob, imageData] = await Promise.all([
    renderCard("story", bowl, derived, "ink"),
    inlineImages(bowlImageSrcs(bowl)),
  ]);
  check();
  const copy = mountExportBowl(
    renderBowlSvg(bowl, derived, { size: VIEW_SIZE, images: "data-uri", imageData }),
  );
  let output: Output | null = null;
  let timeline: Timeline | null = null;
  try {
    // Built directly, not through the registry's masterReplay: the registry keeps one "replay" and
    // would finish the Reveal's replay still playing on the page (Hero does the same). Paused: every
    // frame seeks it.
    timeline = buildReplay(copy.root, bowl, { maxSeconds: 4, reduced: false }).pause();
    const tl = timeline;
    const [images, endCard] = await Promise.all([loadImages(copy.root), decodeBlob(endBlob)]);
    check();
    onProgress(PREP);

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("exportVideo: no 2D canvas");
    const drawer = new FrameDrawer(copy.root, images);

    const target = new BufferTarget();
    output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
    const source = new VideoSampleSource({
      codec: "avc",
      quality: new Quality({ bitrate: 8_000_000 }),
      keyFrameInterval: 2,
    });
    output.addVideoTrack(source, { frameRate: FPS });
    await output.start();

    const frames = framePlan(tl.duration(), FPS);
    const pixels = new Uint8Array(i420Size(W, H));
    // The hook, the hold and the end card each repeat one picture; convert each once.
    const still = new Map<Frame["kind"], Uint8Array>();

    const paint = async (f: Frame): Promise<Uint8Array> => {
      const cached = still.get(f.kind);
      if (cached) return cached;
      ctx.fillStyle = COLOR.surface;
      ctx.fillRect(0, 0, W, H);
      if (f.kind === "end") {
        ctx.drawImage(endCard, 0, 0, W, H);
      } else {
        seekFrame(tl, f);
        await drawer.draw(ctx, BOWL_BOX);
        if (f.kind === "hook") drawName(ctx, derived.name);
      }
      const out = f.kind === "replay" ? pixels : new Uint8Array(pixels.length);
      rgbaToI420(ctx.getImageData(0, 0, W, H).data, W, H, out);
      if (f.kind !== "replay") still.set(f.kind, out);
      return out;
    };

    for (const [i, f] of frames.entries()) {
      check();
      const sample = new VideoSample(await paint(f), {
        format: "I420",
        codedWidth: W,
        codedHeight: H,
        timestamp: i / FPS,
        duration: 1 / FPS,
        colorSpace: LIMITED,
      });
      try {
        await source.add(sample);
      } finally {
        sample.close();
      }
      onProgress(PREP + (1 - PREP) * ((i + 1) / frames.length));
      if (i % 2 === 1) await yieldToPage();
    }
    check();
    await output.finalize();
    output = null;
    if (!target.buffer) throw new Error("exportVideo: the muxer wrote nothing");
    return new Blob([target.buffer], { type: "video/mp4" });
  } finally {
    if (output) await output.cancel().catch(() => undefined);
    timeline?.kill();
    copy.remove();
  }
}
