// C9 video export entry (spec: Video export). Safe-fake stub created by T36; ownership passes to
// T45, which encodes the replay and deletes __STUB__. Until then no browser can export, so the
// share actions never offer it.
import type { Bowl } from "../../contracts/domain.ts";

export const __STUB__ = true;

export function canExportVideo(): boolean {
  return false;
}

export const exportVideo: (
  bowl: Bowl,
  opts: { onProgress(p: number): void; signal: AbortSignal },
) => Promise<Blob> = () => Promise.reject(new Error("exportVideo: not available yet"));
