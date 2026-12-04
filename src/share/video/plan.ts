// The clip's frame plan (spec: Video export, structure about 6 s): a 0.5 s hook frame (the finished
// bowl with its name), 4 s of build replay seeked at 30 fps, then a 1.5 s end card. A replay shorter
// than 4 s (C7 caps it there, a small bowl runs shorter) holds its finished bowl for the rest, so
// every clip is the same 6 s and the end card always lands at the same moment. Pure.

export type Frame =
  { kind: "hook" } | { kind: "replay"; time: number } | { kind: "hold" } | { kind: "end" };

export const HOOK_SECONDS = 0.5;
export const REPLAY_SECONDS = 4;
export const END_SECONDS = 1.5;

/** Every frame in order, for a replay `replaySeconds` long (0 to 4 s, C7 masterReplay). */
export function framePlan(replaySeconds: number, fps: number): Frame[] {
  const frames: Frame[] = [];
  const count = (s: number) => Math.round(s * fps);
  for (let i = 0; i < count(HOOK_SECONDS); i++) frames.push({ kind: "hook" });
  for (let i = 0; i < count(REPLAY_SECONDS); i++) {
    const time = i / fps;
    frames.push(time < replaySeconds ? { kind: "replay", time } : { kind: "hold" });
  }
  for (let i = 0; i < count(END_SECONDS); i++) frames.push({ kind: "end" });
  return frames;
}
