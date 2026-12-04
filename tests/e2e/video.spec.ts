import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type { Bowl } from "../../src/contracts/domain.ts";
import { encode } from "../../src/lib/codec.ts";

// T45: video export in a real browser (spec: Sharing > Video export; T20 spike). The MP4 is read
// back with a tiny box parser, so the check needs no ffprobe: fast start (moov before mdat), H.264
// at 1080x1920, 30 fps, about 6 s. A browser whose WebCodecs cannot encode H.264 only checks that
// Save video is hidden there.
const BOWL: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "extra" }],
  veg: [
    { id: "broccoli", portion: "regular" },
    { id: "corn", portion: "regular" },
  ],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};
const CODE = encode(BOWL);
const EXPORT_MS = 120_000;

const NO_WEB_SHARE = `
  delete Navigator.prototype.share;
  delete Navigator.prototype.canShare;
`;

// Accepts any file, so the MP4 goes to the (fake) share sheet.
const SHARE_FILES = `
  window.__shared = [];
  Object.defineProperty(Navigator.prototype, "canShare", {
    configurable: true,
    value: (d) => Boolean(d && d.files && d.files.length),
  });
  Object.defineProperty(Navigator.prototype, "share", {
    configurable: true,
    value: async (d) => {
      window.__shared.push((d.files || []).map((f) => ({ name: f.name, type: f.type, size: f.size })));
    },
  });
`;

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

/** Requests for the encoder chunk (`encode-<hash>.js` in a build, `encode.ts` under Vite). */
function encoderRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on("request", (r) => {
    if (/\/encode[-.][^/]*\.(js|ts)(\?|$)/.test(r.url())) urls.push(r.url());
  });
  return urls;
}

async function openReveal(page: Page) {
  await page.goto(`/s/${CODE}`);
  await expect(page.getByTestId("reveal")).toBeVisible();
}

/**
 * Whether this browser's WebCodecs encodes H.264 at 1080x1920. Where it does not, Save video must be
 * hidden, and the caller stops there.
 */
async function exportable(page: Page): Promise<boolean> {
  const ok = await page.evaluate<boolean>(`(async () => {
    if (typeof VideoEncoder !== "function") return false;
    for (const codec of ["avc1.640028", "avc1.4d0028", "avc1.424028"]) {
      try {
        const r = await VideoEncoder.isConfigSupported({ codec, width: 1080, height: 1920, bitrate: 8e6, framerate: 30 });
        if (r.supported) return true;
      } catch {}
    }
    return false;
  })()`);
  if (!ok) await expect(page.getByTestId("reveal-save-video")).toHaveCount(0);
  return ok;
}

type Mp4 = {
  top: string[];
  width: number;
  height: number;
  seconds: number;
  frames: number;
  codec: string;
};

/** Just enough of ISO BMFF to check what Instagram and TikTok need. */
function readMp4(buf: Buffer): Mp4 {
  const top: string[] = [];
  for (let at = 0; at + 8 <= buf.length;) {
    const size = buf.readUInt32BE(at);
    top.push(buf.toString("latin1", at + 4, at + 8));
    if (size < 8) break;
    at += size;
  }
  const box = (type: string, from = 0) => {
    const i = buf.indexOf(type, from, "latin1");
    if (i < 4) throw new Error(`no ${type} box`);
    return i - 4;
  };
  const mvhd = box("mvhd");
  const v1 = buf[mvhd + 8] === 1;
  const timescale = buf.readUInt32BE(mvhd + (v1 ? 28 : 20));
  const duration = v1 ? Number(buf.readBigUInt64BE(mvhd + 32)) : buf.readUInt32BE(mvhd + 24);
  // After stsd: "avc1" is also a brand in ftyp.
  const avc1 = box("avc1", box("stsd"));
  const stsz = box("stsz");
  return {
    top,
    width: buf.readUInt16BE(avc1 + 32),
    height: buf.readUInt16BE(avc1 + 34),
    seconds: duration / timescale,
    frames: buf.readUInt32BE(stsz + 16),
    codec: buf.toString("latin1", avc1 + 4, avc1 + 8),
  };
}

test.describe("video export", () => {
  test.describe.configure({ timeout: EXPORT_MS + 30_000 });

  test("Save video encodes a fast-start 1080x1920 H.264 MP4 from a lazy chunk and downloads it", async ({
    page,
  }) => {
    const errors = watch(page);
    const encoder = encoderRequests(page);
    await page.addInitScript(NO_WEB_SHARE);
    await openReveal(page);
    if (!(await exportable(page))) return;
    const button = page.getByTestId("reveal-save-video");
    await expect(button).toHaveText("Save video");
    // The encoder is its own chunk: nothing of it loads before the tap.
    expect(encoder).toEqual([]);

    const download = page.waitForEvent("download", { timeout: EXPORT_MS });
    const started = Date.now();
    await button.click();
    await expect(page.getByTestId("video-progress")).toBeVisible();
    await expect(page.getByTestId("video-progress-ring")).toHaveAttribute("aria-valuenow", /\d+/);
    await expect(page.getByTestId("video-progress-cancel")).toBeFocused();
    const file = await download;
    test.info().annotations.push({ type: "export ms", description: String(Date.now() - started) });
    expect(encoder.length).toBeGreaterThan(0);
    expect(file.suggestedFilename()).toMatch(/\.mp4$/);
    await expect(page.getByTestId("video-progress")).toHaveCount(0);
    await expect(page.getByTestId("toast")).toHaveText("Video saved");

    const mp4 = readMp4(readFileSync(await file.path()));
    expect(mp4.top.slice(0, 3)).toEqual(["ftyp", "moov", "mdat"]);
    expect(mp4.codec).toBe("avc1");
    expect([mp4.width, mp4.height]).toEqual([1080, 1920]);
    // 0.5 s hook + 4 s of replay + 1.5 s end card, at 30 fps.
    expect(mp4.seconds).toBeCloseTo(6, 1);
    expect(mp4.frames).toBe(180);
    expect(errors).toEqual([]);
  });

  test("Cancel stops the export, closes the ring and saves nothing", async ({
    page,
    browserName,
  }) => {
    await page.addInitScript(NO_WEB_SHARE);
    await openReveal(page);
    if (!(await exportable(page))) return;
    let downloads = 0;
    page.on("download", () => (downloads += 1));
    await page.getByTestId("reveal-save-video").click();
    await expect(page.getByTestId("video-progress")).toBeVisible();
    await page.getByTestId("video-progress-cancel").click();
    await expect(page.getByTestId("video-progress")).toHaveCount(0);
    // Focus goes back to Save video. WebKit does not focus a clicked button, so there is nothing to
    // go back to.
    if (browserName === "chromium")
      await expect(page.getByTestId("reveal-save-video")).toBeFocused();
    // Long enough for a stray encode to have finished on this machine.
    await page.waitForTimeout(3000);
    expect(downloads).toBe(0);
    // A new export starts cleanly after a cancel; Esc cancels it too.
    await page.getByTestId("reveal-save-video").click();
    await expect(page.getByTestId("video-progress")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("video-progress")).toHaveCount(0);
  });

  test("where files can be shared, it is Share video and the MP4 goes to the share sheet on a fresh tap", async ({
    page,
  }) => {
    await page.addInitScript(SHARE_FILES);
    await openReveal(page);
    if (!(await exportable(page))) return;
    const button = page.getByTestId("reveal-save-video");
    await expect(button).toHaveText("Share video");
    await button.click();
    const share = page.getByTestId("video-progress-share");
    await expect(share).toBeVisible({ timeout: EXPORT_MS });
    await expect(share).toBeFocused();
    await share.click();
    await expect(page.getByTestId("video-progress")).toHaveCount(0);
    const shared =
      await page.evaluate<{ name: string; type: string; size: number }[][]>("window.__shared");
    expect(shared).toHaveLength(1);
    expect(shared[0]?.[0]?.type).toBe("video/mp4");
    expect(shared[0]?.[0]?.name).toMatch(/\.mp4$/);
    expect(shared[0]?.[0]?.size).toBeGreaterThan(100_000);
  });

  test("a failed export offers Save image and Retry, and downloads nothing unasked", async ({
    page,
  }) => {
    await page.addInitScript(NO_WEB_SHARE);
    await openReveal(page);
    if (!(await exportable(page))) return;
    // The encoder chunk cannot load: the export fails before its first frame.
    await page.route(/\/encode[-.][^/]*\.(js|ts)(\?|$)/, (r) => r.abort());
    let downloads = 0;
    page.on("download", () => (downloads += 1));
    await page.getByTestId("reveal-save-video").click();
    await expect(page.getByTestId("video-progress")).toHaveAttribute("data-state", "failed");
    await expect(page.getByTestId("video-progress-save-image")).toBeFocused();
    await expect(page.getByTestId("video-progress-retry")).toBeVisible();
    expect(downloads).toBe(0);
    const download = page.waitForEvent("download");
    await page.getByTestId("video-progress-save-image").click();
    expect((await download).suggestedFilename()).toMatch(/-story\.png$/);
    await expect(page.getByTestId("video-progress")).toHaveCount(0);
  });
});
