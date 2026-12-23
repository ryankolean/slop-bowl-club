/* global document, XMLSerializer */
// T73: the sauce in a video frame against the same sauce in a bowl the browser plays and draws, while it
// arrives. Runs on export-render.spec.ts's own Vite dev server, like harness.js.
import { mountExportBowl } from "/src/art/export/dom.ts";
import { inlineImages } from "/src/art/export/images.ts";
import { decodeSvg, exportCanvas } from "/src/art/export/raster.ts";
import { bowlImageSrcs, renderBowlSvg } from "/src/art/export/svg.ts";
import { deriveBowl } from "/src/lib/derive.ts";
import { liveBowl } from "/src/lib/live.ts";
import { buildReplay } from "/src/motion/replay.ts";
import { FrameDrawer, loadImages } from "/src/share/video/draw.ts";
import { seekFrame } from "/src/share/video/encode.ts";
import { COLOR } from "/src/styles/tokens.ts";

const SIDE = 1000;
const BOX = { x: 0, y: 0, w: SIDE, h: SIDE };
const SAUCE = '[data-layer="sauce-0"]';
const PARTS = `${SAUCE} [data-look] > [data-part]`;

function surface() {
  const { ctx } = exportCanvas(SIDE, SIDE);
  ctx.fillStyle = COLOR.surface;
  ctx.fillRect(0, 0, SIDE, SIDE);
  return ctx;
}

const pixels = (ctx) => ctx.getImageData(0, 0, SIDE, SIDE).data;

/** The browser's drawing of `root` as it stands, without whatever `drop` matches. */
async function browserPixels(root, drop) {
  const copy = root.cloneNode(true);
  if (drop) for (const el of copy.querySelectorAll(drop)) el.remove();
  const ctx = surface();
  const img = await decodeSvg(new XMLSerializer().serializeToString(copy));
  ctx.drawImage(img, 0, 0, SIDE, SIDE);
  return pixels(ctx);
}

/**
 * How wrong the video is about what the sauce (or one part of it) paints, as a share of what it paints: 0
 * is the same, 1 is leaving it out. Where the live bowl has none of it yet, any of it in the video is wrong. Each side is first compared with itself without that paint, so a
 * base's grain, which WebKit draws differently on a canvas, stays out of it.
 */
function wrong(video, live) {
  let ink = 0;
  let off = 0;
  for (let i = 0; i < live.whole.length; i++) {
    const painted = live.whole[i] - live.without[i];
    ink += Math.abs(painted);
    off += Math.abs(video.whole[i] - video.without[i] - painted);
  }
  return { ink, wrong: ink > 0 ? off / ink : off };
}

/** When the sauce's own entrance runs in the replay, in the replay's seconds. */
function sauceSpan(tl, root) {
  const layer = root.querySelector(SAUCE);
  // Its one tween runs a clock; the layer it draws is the tween's `data` (motion/entrances/sauce.ts).
  const own = tl
    .getChildren(false, false, true)
    .find((c) => c.getChildren(true, true, false).some((t) => t.vars.data === layer));
  return { from: own.startTime(), seconds: own.duration() / own.timeScale() };
}

/** Per moment (a share of the sauce's entrance, 1 being the end of the replay): each part's `wrong`. */
export async function sauceFrames(bowl, moments) {
  const imageData = await inlineImages(bowlImageSrcs(bowl));
  const svg = renderBowlSvg(bowl, deriveBowl(bowl), { size: SIDE, images: "data-uri", imageData });
  const replay = (root) => buildReplay(root, bowl, { maxSeconds: 4, reduced: false }).pause();

  // The two bowls are mounted in turn: a second copy would borrow the first one's clip paths.
  const shown = mountExportBowl(svg);
  const played = replay(shown.root);
  const { from, seconds } = sauceSpan(played, shown.root);
  const times = moments.map((m) => (m === 1 ? played.duration() : from + m * seconds));
  // The sauce whole, then each of its parts, by the selector that takes it away.
  const drops = { sauce: SAUCE };
  for (const el of shown.root.querySelectorAll(PARTS)) {
    drops[el.dataset.part] = `${SAUCE} [data-part="${el.dataset.part}"]`;
  }
  const live = [];
  let now = 0;
  for (const time of times) {
    // Played through at 60 frames a second, as the page shows it; the video jumps instead.
    for (; now < time; now += 1 / 60) played.time(now);
    played.time(time);
    const whole = await browserPixels(shown.root);
    const seen = {};
    for (const [part, drop] of Object.entries(drops)) {
      seen[part] = { whole, without: await browserPixels(shown.root, drop) };
    }
    live.push(seen);
  }
  played.kill();
  shown.remove();

  const { root, remove } = mountExportBowl(svg);
  const tl = replay(root);
  const drawer = new FrameDrawer(root, await loadImages(root));
  const framePixels = async (drop) => {
    const gone = drop ? [...root.querySelectorAll(drop)] : [];
    const marks = gone.map((el) => {
      const mark = document.createComment("");
      el.replaceWith(mark);
      return mark;
    });
    const ctx = surface();
    await drawer.draw(ctx, BOX);
    marks.forEach((mark, i) => mark.replaceWith(gone[i]));
    return pixels(ctx);
  };
  const out = [];
  // The encoder draws its hook frame first, so every later frame is a rewind from the end.
  seekFrame(tl, { kind: "hook" });
  for (const [i, time] of times.entries()) {
    seekFrame(tl, moments[i] === 1 ? { kind: "hold" } : { kind: "replay", time });
    const whole = await framePixels();
    const result = {};
    for (const [part, drop] of Object.entries(drops)) {
      result[part] = wrong({ whole, without: await framePixels(drop) }, live[i][part]);
    }
    out.push({ moment: moments[i], parts: result });
  }
  tl.kill();
  remove();
  return out;
}

/**
 * How much of the sauce still jumps when its pour hands over to the static drawing, as a share of its ink:
 * the last moment of the pour against the end. A mask that misses an edge, or a copy out of place, shows here.
 */
export async function sauceLands(bowl) {
  const { sauces } = liveBowl(bowl);
  const imageData = await inlineImages(bowlImageSrcs(bowl));
  const svg = renderBowlSvg(bowl, { sauces }, { size: SIDE, images: "data-uri", imageData });
  const { root, remove } = mountExportBowl(svg);
  const tl = buildReplay(root, bowl, { maxSeconds: 4, reduced: false }).pause();
  const { from, seconds } = sauceSpan(tl, root);
  tl.time(from + seconds * 0.998);
  const pouring = root.querySelector(`${SAUCE} [data-pour]`) !== null;
  const before = await browserPixels(root);
  tl.progress(1);
  const after = await browserPixels(root);
  const bare = await browserPixels(root, SAUCE);
  tl.kill();
  remove();
  return { pouring, ...wrong({ whole: before, without: bare }, { whole: after, without: bare }) };
}
