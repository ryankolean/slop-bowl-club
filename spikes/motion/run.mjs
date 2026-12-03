// T19 motion spike runner (throwaway). Usage: node spikes/motion/run.mjs [outDir] [runs]
// Serves page.html with the placeholder art and GSAP from node_modules, drives it under the
// emulated phones (D14) with Playwright, samples memory between phases, writes results.json.
import { execFileSync } from "node:child_process";
import { createReadStream, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium, devices, webkit } from "@playwright/test";

const ROOT = resolve(import.meta.dirname, "../..");
const OUT = process.argv[2] ?? mkdtempSync(join(tmpdir(), "t19-motion-"));
const RUNS = Number(process.argv[3] ?? 3);
const ONLY = process.argv[4];
mkdirSync(OUT, { recursive: true });

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  const files = {
    "/": ["spikes/motion/page.html", "text/html"],
    "/gsap.js": ["node_modules/gsap/dist/gsap.min.js", "text/javascript"],
    "/Flip.js": ["node_modules/gsap/dist/Flip.min.js", "text/javascript"],
    "/DrawSVGPlugin.js": ["node_modules/gsap/dist/DrawSVGPlugin.min.js", "text/javascript"],
  };
  const art = /^\/art\/([\w-]+)\.webp$/.exec(url.pathname);
  const hit = art ? [`src/art/placeholders/${art[1]}.webp`, "image/webp"] : files[url.pathname];
  if (!hit) {
    res.statusCode = 404;
    res.end();
    return;
  }
  res.setHeader("content-type", hit[1]);
  res.setHeader("cache-control", "no-store");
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
].filter((p) => !ONLY || p.id.startsWith(ONLY));

// Resident memory (KB) of the processes this run's browser started. Chromium and WebKit both
// split into content, GPU and helper processes, and WebKit's are XPC services owned by launchd,
// so they are found by build path and by not existing before launch (other sessions may run
// Playwright at the same time).
function procs(match) {
  return execFileSync("ps", ["-A", "-o", "pid=,rss=,command="], { encoding: "utf8" })
    .split("\n")
    .filter((l) => l.includes(match))
    .map((l) => {
      const [pid, rss, ...cmd] = l.trim().split(/\s+/);
      return { pid: Number(pid), rss: Number(rss), cmd: cmd.join(" ") };
    });
}
function rss(match, before) {
  const mine = procs(match).filter((x) => !before.has(x.pid));
  const sum = (re) => mine.filter((x) => re.test(x.cmd)).reduce((a, x) => a + x.rss, 0) / 1024;
  return {
    totalMB: sum(/./),
    contentMB: sum(/--type=renderer|WebContent/),
    gpuMB: sum(/--type=gpu-process|WebKit\.GPU/),
  };
}

const TRACE_CATEGORIES = [
  "devtools.timeline",
  "disabled-by-default-devtools.timeline",
  "blink.user_timing",
  "cc",
  "gpu",
];
const TRACE_TASKS = {
  raster: /^(RasterTask|TileTaskManager::.*|ImageDecodeTask)$/,
  paint: /^(Paint|PaintImage)$/,
  gpu: /^(GPUTask|SkiaRenderer::.*|DrawFrame)$/,
  styleLayout: /^(UpdateLayoutTree|Layout|PrePaint|Layerize)$/,
};
// Sums complete events per task kind inside each case window (performance.mark pairs).
function traceCases(trace) {
  const events = trace.traceEvents ?? trace;
  const marks = {};
  for (const e of events) {
    const m = /^case:(.+):(start|end)$/.exec(e.name ?? "");
    if (m && e.cat?.includes("user_timing")) (marks[m[1]] ??= {})[m[2]] = e.ts;
  }
  const out = {};
  for (const [label, { start, end }] of Object.entries(marks)) {
    if (start === undefined || end === undefined) continue;
    const row = { windowMs: (end - start) / 1000 };
    for (const [kind, re] of Object.entries(TRACE_TASKS)) {
      row[`${kind}Ms`] =
        events
          .filter((e) => e.ph === "X" && e.ts >= start && e.ts <= end && re.test(e.name ?? ""))
          .reduce((a, e) => a + (e.dur ?? 0), 0) / 1000;
    }
    out[label] = row;
  }
  return out;
}

const results = [];
const detections = {};
for (const p of PROFILES) {
  const match = /.*ms-playwright\/[a-z]+/.exec(p.browser.executablePath())?.[0] ?? "ms-playwright";
  const before = new Set(procs(match).map((x) => x.pid));
  const browser = await p.browser.launch();
  for (let run = 1; run <= RUNS; run++) {
    const context = await browser.newContext({ ...devices[p.device] });
    const page = await context.newPage();
    page.on("pageerror", (e) => console.error(`[${p.id}] pageerror`, e.message));
    await page.goto(base);
    await page.waitForFunction(() => "spikeLoaded" in globalThis);
    let cdp = null;
    if (p.browser === chromium) {
      cdp = await context.newCDPSession(page);
      await cdp.send("Performance.enable");
      if (p.cdp > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: p.cdp });
    }
    await page.evaluate((s) => globalThis.setSlow(s), p.slow);
    detections[p.id] ??= await page.evaluate(() => globalThis.detect());
    const mem = async (label) => {
      const m = { label, ...rss(match, before) };
      if (cdp) {
        const { metrics } = await cdp.send("Performance.getMetrics");
        const get = (n) => metrics.find((x) => x.name === n)?.value;
        m.jsHeapUsedMB = get("JSHeapUsedSize") / 1048576;
        m.domNodes = get("Nodes");
      }
      return m;
    };
    const r = { profile: p.id, run, memory: [await mem("blank")] };
    try {
      r.decode = await page.evaluate(() => globalThis.phaseDecode());
      r.memory.push(await mem("decoded"));
      r.build = await page.evaluate(() => globalThis.phaseBuild());
      r.memory.push(await mem("built"));
      // Chromium headless runs rAF on a timer, so its frame times barely see raster cost. The
      // trace does: raster, paint and GPU task time is summed per measured case.
      if (cdp) await browser.startTracing(page, { categories: TRACE_CATEGORIES });
      r.motion = await page.evaluate(() => globalThis.phaseMotion());
      if (cdp) {
        const buf = await browser.stopTracing();
        const file = join(OUT, `${p.id}-${run}.trace.json`);
        writeFileSync(file, buf);
        r.trace = { file, cases: traceCases(JSON.parse(buf.toString("utf8"))) };
      }
      r.memory.push(await mem("after-motion"));
      const f = r.motion;
      console.log(
        `${p.id} #${run}: decode seq ${Math.round(r.decode.sequentialStats.sum)} ms, par ${Math.round(r.decode.parallelMs)} ms; ` +
          `nodes use ${r.build.use.nodes.total} nested ${r.build.nested.nodes.total}; ` +
          `flip setup ${f.flip.setupMs.toFixed(1)} ms p95 ${f.flip.frames?.p95.toFixed(1)} long ${f.flip.longFrames} ok ${f.flip.midpointBetween}; ` +
          `direct setup ${f.direct.setupMs.toFixed(1)} ms; goo apply ${f.goo.gooApply.setupMs.toFixed(1)} ms; ` +
          `replay ${f.replay.durationS.toFixed(2)} s long ${f.replay.longFrames} dropped ${f.replay.dropped}; ` +
          `rss ${r.memory.map((m) => Math.round(m.totalMB)).join("/")} MB (content ${r.memory.map((m) => Math.round(m.contentMB)).join("/")})`,
      );
    } catch (e) {
      r.error = String(e);
      console.log(`${p.id} #${run}: ERROR ${r.error}`);
    }
    results.push(r);
    await context.close();
  }
  await browser.close();
}
server.close();

writeFileSync(join(OUT, "results.json"), JSON.stringify({ detections, results }, null, 2));
console.log(`\nwrote ${join(OUT, "results.json")}`);
