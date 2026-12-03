// T20 video export spike runner (throwaway). Usage: node spikes/video/run.mjs [outDir] [runs]
// Serves page.html, drives it under emulated phones with Playwright, saves each encoded file,
// then probes the MP4s with ffprobe and fully decodes them with ffmpeg.
import { execFileSync } from "node:child_process";
import { createReadStream, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium, devices, webkit } from "@playwright/test";

const ROOT = resolve(import.meta.dirname, "../..");
const OUT = process.argv[2] ?? mkdtempSync(join(tmpdir(), "t20-video-"));
const RUNS = Number(process.argv[3] ?? 3);

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  if (req.method === "POST" && url.pathname.startsWith("/upload/")) {
    const name = decodeURIComponent(url.pathname.slice("/upload/".length)).replace(/[^\w.-]/g, "_");
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      writeFileSync(join(OUT, name), Buffer.concat(chunks));
      res.end("ok");
    });
    return;
  }
  const files = {
    "/": ["spikes/video/page.html", "text/html"],
    "/mediabunny.mjs": ["node_modules/mediabunny/dist/bundles/mediabunny.mjs", "text/javascript"],
  };
  const art = /^\/art\/([\w-]+)\.webp$/.exec(url.pathname);
  const hit = art ? [`src/art/placeholders/${art[1]}.webp`, "image/webp"] : files[url.pathname];
  if (!hit) {
    res.statusCode = 404;
    res.end();
    return;
  }
  res.setHeader("content-type", hit[1]);
  createReadStream(join(ROOT, hit[0])).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", () => r(undefined)));
const address = server.address();
const base = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}/`;

// `cdp` is real CPU throttling (Chromium only); `slow` is the in-page busy-wait stand-in.
const PROFILES = [
  { id: "pixel7-x1", browser: chromium, device: "Pixel 7", cdp: 1, slow: 1 },
  { id: "pixel7-cdp4", browser: chromium, device: "Pixel 7", cdp: 4, slow: 1 },
  { id: "pixel7-slow4", browser: chromium, device: "Pixel 7", cdp: 1, slow: 4 },
  { id: "iphone13-x1", browser: webkit, device: "iPhone 13", cdp: 1, slow: 1 },
  { id: "iphone13-slow4", browser: webkit, device: "iPhone 13", cdp: 1, slow: 4 },
];
// `pixel`: i420 converts to limited range in JS (yuv420p); canvas hands the canvas to the
// encoder (full range, yuvj420p), kept as a cost reference.
const MODES = [
  { mode: "wc-svg", pixel: "i420" },
  { mode: "wc-direct", pixel: "i420" },
  { mode: "wc-direct", pixel: "canvas" },
  { mode: "mr", pixel: "canvas" },
];

const results = [];
const detections = {};
for (const p of PROFILES) {
  const browser = await p.browser.launch();
  for (const { mode, pixel } of MODES) {
    for (let run = 1; run <= RUNS; run++) {
      // A fresh context per run, so no decoded-image cache carries over.
      const context = await browser.newContext({ ...devices[p.device] });
      const page = await context.newPage();
      page.on("pageerror", (e) => console.error(`[${p.id}] pageerror`, e.message));
      await page.goto(base);
      await page.waitForFunction(() => "spikeLoaded" in globalThis);
      if (p.cdp > 1) {
        const cdp = await context.newCDPSession(page);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: p.cdp });
      }
      detections[p.id] ??= await page.evaluate(() => globalThis.detect());
      const name = `${p.id}-${mode}-${pixel}-${run}`;
      try {
        const r = await page.evaluate((o) => globalThis.runSpike(o), {
          mode,
          pixel,
          slow: p.slow,
          name,
        });
        results.push({ profile: p.id, mode, pixel, run, ...r });
        console.log(
          `${name}: total ${Math.round(r.totalMs)} ms, draw ${Math.round(r.drawMs)} ms, ${r.bytes} B` +
            (r.dropped === undefined ? "" : `, dropped ${r.dropped}, ${r.mimeType}`),
        );
      } catch (e) {
        results.push({ profile: p.id, mode, pixel, run, error: String(e) });
        console.log(`${name}: ERROR ${String(e)}`);
      }
      await context.close();
    }
  }
  await browser.close();
}
server.close();

const probes = {};
for (const r of results) {
  if (!r.file || probes[r.file]) continue;
  const path = join(OUT, r.file);
  const probe = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=codec_name,profile,level,pix_fmt,color_range,color_space,width,height,r_frame_rate,avg_frame_rate,nb_frames,duration,bit_rate:format=format_name,duration",
      "-of",
      "default=noprint_wrappers=1",
      path,
    ],
    { encoding: "utf8" },
  );
  let decode = "ok";
  try {
    execFileSync("ffmpeg", ["-v", "error", "-i", path, "-f", "null", "-"], { encoding: "utf8" });
  } catch (e) {
    decode = String(e);
  }
  probes[r.file] = { probe, decode, topLevelBoxes: r.file.endsWith(".mp4") ? boxes(path) : null };
}

// Top-level MP4 box order: `moov` before `mdat` means the file is fast-start (streams on upload).
function boxes(path) {
  const b = readFileSync(path);
  const out = [];
  for (let o = 0; o + 8 <= b.length;) {
    let size = b.readUInt32BE(o);
    if (size === 1) size = Number(b.readBigUInt64BE(o + 8));
    out.push(b.toString("latin1", o + 4, o + 8));
    if (size < 8) break;
    o += size;
  }
  return out;
}

writeFileSync(join(OUT, "results.json"), JSON.stringify({ detections, results, probes }, null, 2));
console.log(`\nwrote ${join(OUT, "results.json")}`);
