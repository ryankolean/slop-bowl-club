# T20 spike: video export (SUMMIT-470)

Throwaway spike for spec section "Video export". Its goal: decide how T45 turns the bowl build into a 6 s, 30 fps, 1080x1920 H.264 MP4 that Instagram and TikTok accept, and whether 180 frames encode in 10 s or less on the emulated `iPhone 13` profile with a 4x CPU throttle.

**Result:** yes, with one path. On `iPhone 13` WebKit with a 4x CPU slowdown, WebCodecs H.264 plus the mediabunny MP4 muxer, with the photo layers drawn straight onto the canvas and a JS conversion to limited-range I420, encodes 180 frames in a **median of 8.9 s**. Its output passes the probe: `h264`, `yuv420p`, 1080x1920, `30/1`, 180 frames, fast start. The spec's default path (rasterize the whole SVG every frame) takes 23.4 s, and MediaRecorder fails the probe. On `Pixel 7` Chromium with CDP 4x throttling, no complete-frame path gets under 10 s (best: 18.8 s, or 25.3 s for a file that passes the probe). See [Decisions for the owner](#decisions-for-the-owner).

## Setup

| | |
|---|---|
| Host | Apple M1 Pro, 16 GB, macOS 27.2, 10 logical cores |
| Browsers | Playwright 1.65.2 bundled builds, headless: Chromium 159.0.8154.6 (`chromium_headless_shell`, the same build `npm run test:e2e` uses) and WebKit (Safari 27.2 engine, macOS build) |
| Profiles | `devices["iPhone 13"]` on WebKit, `devices["Pixel 7"]` on Chromium (D14: emulated devices only) |
| Muxer | `mediabunny` 1.66.0 (MPL-2.0, free, no account), dev dependency only. `mp4-muxer`, which the spec names, is deprecated in favor of mediabunny by the same author |
| Probe | `ffprobe` and `ffmpeg` 9.0.2 (Homebrew, already installed) |
| Frames | 180 = a 0.5 s hook (finished bowl plus name), 4 s build replay, 1.5 s end card (name, kcal / P / C / F, allergen tags, URL drawn on the canvas) |
| Scene | linen background, bowl, 12 items x 6 pieces = 72 photo pieces (real placeholders from `src/art/placeholders/`, 640x640 WebP, 1.1 MB in total), one vector sauce drizzle, canvas text |
| Encoder | `codec: "avc"`, 8 Mbit/s, key frame every 2 s. mediabunny picked `avc1.640028` (High 4.0) in Chromium and `avc1.424028` (Baseline 4.0) in WebKit |
| Runs | 3 runs per cell, fresh browser context each run (no decoded-image cache carried over). Medians below |

The bowl animation is a stand-in: plain eased drop-in per piece, computed per frame, not the C7 `masterReplay` GSAP timeline (T25 has not landed). Seeking a paused GSAP timeline is cheap next to rasterizing, so this should not move the numbers much. It is still a gap: T45 should re-measure with the real timeline and the real kits.

## Paths compared

| Path | What it does |
|---|---|
| `wc-svg` | The spec's primary path, worst case. Every frame: update the export-mode SVG (photos inlined as data URIs), `XMLSerializer`, Blob URL, `Image.decode()`, `drawImage` to the 1080x1920 canvas, draw text. Then WebCodecs `VideoEncoder` H.264 into MP4. No frame caching |
| `wc-direct` | The optimization the spec names: photo layers drawn straight onto the canvas from pre-decoded `ImageBitmap`s at positions from the timeline. Only the vector sauce layer goes through SVG rasterizing. Same encoder |
| `pixel: i420` | Reads the canvas back (`getImageData`), converts RGB to BT.709 limited-range I420 in JS, and hands that buffer to the encoder with `colorSpace { fullRange: false }` |
| `pixel: canvas` | Hands the canvas to the encoder directly (mediabunny `CanvasSource`). Fastest, but both engines then encode full range: ffprobe reports `yuvj420p`, which fails the upload spec check. Kept as a cost reference |
| `mr` | The spec's fallback: draw in real time (the `wc-direct` drawing) and record `canvas.captureStream(30)` with `MediaRecorder`. Both engines offered `video/mp4;codecs=avc1.640028` |

## CPU throttling and how WebKit was measured

- **Chromium:** real throttling through CDP `Emulation.setCPUThrottlingRate { rate: 4 }`. CDP throttles the renderer's main thread. The hardware encoder runs in another process and is not slowed, as on a phone with a hardware encoder.
- **WebKit:** Playwright has no CPU throttling for WebKit (CDP is Chromium only). As a stand-in, the page busy-waits for 3x each frame's main-thread drawing time after drawing it (`slow: 4`), so main-thread work costs 4x. The encoder is left alone, as with CDP.
- **Calibration:** the same busy-wait in Chromium (`pixel7-slow4`) lands within 4 to 6% of real CDP 4x on every WebCodecs path (33.2 vs 34.7 s, 23.7 vs 25.3 s, 17.8 vs 18.8 s). The stand-in is slightly optimistic, so WebKit numbers carry a margin of about 6%.

## Timings (180 frames, median of 3, ms)

`total` is from muxer start to the finished MP4 in memory (rasterize, convert, encode, mux). `draw` is the main-thread share (including the busy-wait). Asset loading (80 to 270 ms) is separate and excluded.

| Profile | Path | Total | Draw | Size | Probe | Under 10 s |
|---|---|---:|---:|---:|---|---|
| iPhone 13 WebKit, no throttle | wc-svg / i420 | 5,610 | 5,443 | 4.45 MB | pass | yes |
| | wc-direct / i420 | 2,286 | 2,125 | 4.46 MB | pass | yes |
| | wc-direct / canvas | 1,017 | 416 | 4.56 MB | fails (yuvj420p) | yes |
| | mr | 6,032 (real time) | 914 | 3.46 MB | fails (yuvj420p, VFR) | yes, 0 dropped |
| **iPhone 13 WebKit, 4x (stand-in)** | wc-svg / i420 | 23,351 | 23,272 | 4.44 MB | pass | no |
| | **wc-direct / i420** | **8,854** (runs: 8,572 / 9,225 / 8,854) | 8,782 | 4.46 MB | **pass** | **yes** |
| | wc-direct / canvas | 2,357 | 1,949 | 4.56 MB | fails (yuvj420p) | yes |
| | mr | 6,012 (real time) | 3,420 | 3.28 MB | fails (yuvj420p, VFR) | 1 to 10 frames dropped |
| Pixel 7 Chromium, no throttle | wc-svg / i420 | 8,419 | 8,317 | 3.81 MB | pass | yes |
| | wc-direct / i420 | 6,050 | 5,835 | 3.91 MB | pass | yes |
| | wc-direct / canvas | 4,337 | 4,194 | 3.98 MB | fails (yuvj420p) | yes |
| | mr | 6,002 (real time) | 4,250 | 1.80 MB | fails (yuvj420p, VFR, fragmented) | yes, 0 dropped |
| **Pixel 7 Chromium, CDP 4x** | wc-svg / i420 | 34,650 | 34,332 | 3.81 MB | pass | no |
| | wc-direct / i420 | 25,274 | 24,678 | 3.91 MB | pass | no |
| | wc-direct / canvas | 18,847 | 18,241 | 3.98 MB | fails (yuvj420p) | no |
| | mr | 6,044 (real time) | 5,877 | 0.85 MB | fails | **121 to 125 of 180 frames dropped** |
| Pixel 7 Chromium, 4x (stand-in, calibration) | wc-svg / i420 | 33,172 | 33,037 | 3.81 MB | pass | no |
| | wc-direct / i420 | 23,703 | 23,497 | 3.91 MB | pass | no |
| | wc-direct / canvas | 17,814 | 17,625 | 3.98 MB | fails (yuvj420p) | no |
| | mr | 6,027 (real time) | 5,846 | 0.99 MB | fails | 112 to 114 dropped |

What the numbers say:

- **Drawing dominates; encoding is nearly free.** On every path that passes the probe, `draw` is 93 to 99% of `total`. The hardware H.264 encoder keeps up. The work to cut is rasterizing and the pixel readback.
- **Full-SVG rasterizing per frame is too slow.** It is 2.6x the `wc-direct` cost in WebKit. The spec's "draw the photo layers straight onto the canvas" optimization is required, not optional.
- **Limited range costs time.** The I420 readback and JS conversion add about 7 ms per frame unthrottled in WebKit (2.3 s vs 1.0 s) and about 36 ms per frame at 4x. It is the largest single cost on the passing path. It is needed because handing a canvas to `VideoEncoder` produces full-range (`yuvj420p`) video in both engines, and passing a limited-range `colorSpace` with the canvas does not change that (tested, still `yuvj420p`).
- **MediaRecorder is not a usable fallback under load.** It always takes real time (6 s). Even unthrottled it writes variable frame rate (`r_frame_rate` 600/1 in WebKit, 60000/1001 in Chromium) in full range. At 4x on Chromium it dropped two thirds of the frames: the file is a 6 s clip of about 55 frames.
- **Chromium numbers are pessimistic.** `chromium_headless_shell` draws the canvas in software. A side check with the new headless mode (`channel: "chromium"`, GPU canvas) drew the unthrottled `wc-direct / canvas` run in 1.2 s instead of 4.1 s. Its GPU readback made the `i420` path slower, though (6.5 s draw). A real Pixel 7 sits somewhere in between, which emulation cannot settle.

## Probe output

Passing file, `iphone13-slow4-wc-direct-i420-1.mp4` (the recommended path, WebKit, 4x):

```
$ ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,profile,level,pix_fmt,color_range,color_space,width,height,r_frame_rate,avg_frame_rate,nb_frames,duration,bit_rate:format=format_name,duration -of default=noprint_wrappers=1 iphone13-slow4-wc-direct-i420-1.mp4
codec_name=h264
profile=Baseline
width=1080
height=1920
pix_fmt=yuv420p
level=40
color_range=tv
color_space=bt709
r_frame_rate=30/1
avg_frame_rate=30/1
duration=6.000000
bit_rate=5942326
nb_frames=180
format_name=mov,mp4,m4a,3gp,3g2,mj2
duration=6.000000
$ ffmpeg -v error -i iphone13-slow4-wc-direct-i420-1.mp4 -f null - && echo DECODE_OK
DECODE_OK
```

Top-level boxes: `ftyp, moov, mdat` (fast start, `moov` first). The Chromium file from the same path probes the same except `profile=High`. All 60 files decode cleanly with `ffmpeg -f null`.

Failing files, for contrast:

| File | pix_fmt | color_range | r_frame_rate / avg | nb_frames | Boxes |
|---|---|---|---|---|---|
| `*-wc-direct-canvas-*.mp4` | yuvj420p | pc | 30/1 / 30/1 | 180 | ftyp, moov, mdat |
| `iphone13-*-mr-*.mp4` | yuvj420p | pc | 600/1 / about 28.2 | N/A | ftyp, moov, moof, mdat |
| `pixel7-*-mr-*.mp4` | yuvj420p | pc | 60000/1001 or 30000/1 / 9 to 23 | N/A | ftyp, moov, moof, mdat, mfra (fragmented) |

Instagram and TikTok both re-encode uploads, so a `yuvj420p` file would probably still upload. The task's check is `yuv420p`, and only the `i420` path meets it.

## What emulation cannot show

- **WebCodecs on real iOS Safari.** The Playwright WebKit build is the macOS engine with an iOS 15 user agent. `VideoEncoder` and `canEncodeVideo("avc", 1080x1920)` were true here, and H.264 encode went through macOS VideoToolbox. On iPhone, WebKit shipped `VideoEncoder` in Safari 16.4. This spike did not verify iOS-specific limits on encoder instances, resolution or profile, and could not. T45 must feature-detect with `VideoEncoder.isConfigSupported` (mediabunny's `canEncodeVideo`), not the user agent.
- **CPU and GPU speed.** The WebKit 4x figure is an M1 Pro main thread slowed by a busy-wait. It is not an A15. GPU canvas compositing, `getImageData` readback cost and hardware encoder throughput on the phone are not represented (D14 known gap).
- **Memory.** iOS caps canvas memory and kills heavy tabs. A 1080x1920 canvas plus a 3 MB I420 buffer plus about 1.1 MB of decoded photos was fine here, but that is not evidence for iOS.
- **Instagram and TikTok playback.** No upload was made: that needs the owner's accounts. The probe proves the published specs (H.264, yuv420p, 1080x1920, 30 fps, MP4 fast start), not that the apps accept the file.

## Recommendation for T45

1. **Primary path:** WebCodecs `VideoEncoder` (`codec: "avc"`, about 8 Mbit/s, key frame every 2 s) into MP4 with `mediabunny` (`Mp4OutputFormat({ fastStart: "in-memory" })`, `BufferTarget`), lazy-loaded with the export chunk. Use `mediabunny`, not `mp4-muxer` (deprecated). Gate on `canEncodeVideo("avc", { width: 1080, height: 1920 })`.
2. **Draw photos directly.** Draw photo layers with `drawImage` from the decoded asset cache, at transforms read from the paused export timeline. Rasterize only the vector layers (sauce, any SVG-only art) through `XMLSerializer` and `Image.decode()`. Do not rasterize the whole export SVG per frame.
3. **Encode limited range.** Read the canvas back and convert it to BT.709 limited-range I420. Pass `VideoSample(buffer, { format: "I420", colorSpace: { primaries: "bt709", transfer: "bt709", matrix: "bt709", fullRange: false } })` through a `VideoSampleSource`. This gives `yuv420p`. The conversion is the main cost, so T45 should try, in order:
   1. run the conversion in a Worker, overlapping frame N's conversion with frame N+1's drawing;
   2. do it in a WebGL shader with `readPixels` of the Y and UV planes;
   3. reuse the rasterized frame for the 0.5 s hook and the 1.5 s end-card background. These 60 frames show the finished bowl, so this cuts a third of the drawing, but each frame still needs converting.

   None of these were measured here.
4. **Fallback:** no MediaRecorder path for export. It is real time, variable frame rate, full range, and drops most frames on a slow phone. Where `VideoEncoder` cannot encode AVC at 1080x1920, hide "Save video" (the spec already says "hidden when neither path works") and leave "Save image". If the owner wants a video on such browsers anyway, MediaRecorder MP4 is the only option, and it should be labeled best effort.
5. **Budget:** keep the cancellable progress ring. On a slow Android the WebCodecs path took about 25 s at CDP 4x here (software canvas, pessimistic). It still produces a correct file, only slower.
6. **Re-measure in T45** with the real GSAP `masterReplay`, real kits and real fonts. Run the owner's iPhone and Pixel smoke check (D14) before launch: export once on each, then upload to Instagram and TikTok.

## Decisions for the owner

- **Slow Android over 10 s.** The 10 s target is met for the `iPhone 13` profile only. On `Pixel 7` with CDP 4x, the passing path takes about 25 s. Options: (a) accept a longer progress ring on slow Android (recommended: the file is still correct); (b) drop to `yuvj420p` there to save about 6 s, since Instagram and TikTok re-encode anyway; (c) cut the export to 720x1280, which goes against the 1080x1920 spec.
- **MediaRecorder fallback.** The spec names it. This spike recommends dropping it and hiding "Save video" where WebCodecs AVC is missing. Confirm, or keep it as a labeled best-effort path.
- **Instagram and TikTok upload proof.** This needs the owner's accounts: upload one generated MP4 to each app from a phone. A sample file comes from `node spikes/video/run.mjs <dir> 1`.

## Reproduce

```
npm ci
node spikes/video/run.mjs "$(mktemp -d)" 3   # 10 to 15 minutes; prints timings, writes results.json and every file
```

`spikes/video/page.html` holds the scene and the three paths. `spikes/video/run.mjs` serves it, drives the profiles with Playwright, then runs `ffprobe` and `ffmpeg` on every file. Both are throwaway: nothing in `src/` imports them.
