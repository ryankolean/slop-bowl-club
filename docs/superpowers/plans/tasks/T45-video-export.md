# T45 Video export (SUMMIT-500)

Spec: Sharing > Video export, Export render; Empty, loading and error states. Spike: `docs/spikes/video.md` (T20). Contracts: C6 (export copy, layer ids), C7 (`masterReplay`), C9 (`exportVideo`, `ShareSheetProps.onSaveVideo`), C10 (share, download adapters).

## Decisions

- **Encoder:** WebCodecs H.264 into MP4 with `mediabunny` (fast start, in-memory buffer), as the spike recommends. `mp4-muxer` is deprecated in its favor. Frames go in as BT.709 limited-range I420, so the file probes as `yuv420p`.
- **No MediaRecorder fallback.** The spike found it real time, variable frame rate, full range and dropping two thirds of the frames on a throttled phone. Where WebCodecs cannot encode H.264 at 1080x1920 (probed with `VideoEncoder.isConfigSupported`), Save video is hidden (spec: "hidden when neither path works").
- **Frames:** photo layers are drawn straight onto the canvas from decoded images at the transforms GSAP writes into the hidden export copy; only the vector layers (sauces, steam) are rasterized as SVG, and only when they change. The spike measured whole-SVG rasterizing at 2.6x the cost.
- **Structure:** 0.5 s hook (end state plus name), the master replay seeked at 30 fps, then 1.5 s of the story card (T35) as the end card.
- **Delivery:** where video files can be shared, the panel offers "Share video" on a fresh tap (the starting tap's user activation has expired by then); elsewhere it downloads and toasts "Video saved". Failure shows "Save image" and "Retry" in the panel, since the C9 toast has only Undo.
- **Lazy:** `src/share/video/index.ts` only feature-detects; `encode.ts` (mediabunny and the frame code) is a dynamic import.

## Steps

- [x] Amend T45 owns (first commit): `src/share/actions.ts` loses `saveVideo`; Reveal unit test, share e2e, w20-share fixture and the baselines where Save video now shows.
- [x] Failing tests: `tests/unit/video-frames.test.ts` (frame plan, I420), `tests/unit/video-progress.test.tsx` (session and panel), Reveal hidden and label cases, `tests/e2e/video.spec.ts` (real encode, MP4 boxes, lazy chunk, cancel, share, failure).
- [x] `src/share/video/{index,plan,i420,draw,encode,session}.ts`, `src/components/VideoProgress/`.
- [x] Wire Reveal (hidden, "Share video" label), ShareSheet (label), Build (mount the panel, route `onSaveVideo`).
- [ ] `npm run verify`, `npm run test:e2e`, visual baselines via `visual-baselines.yml`, UI at 375 / 768 / 1280.
