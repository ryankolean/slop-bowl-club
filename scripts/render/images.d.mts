// Types for images.mjs (a Vite module, imported by TypeScript tests).
export function encodePng(rgba: Uint8Array | Uint8ClampedArray, w: number, h: number): Uint8Array;
export function inlineImages(srcs: readonly string[]): Promise<Record<string, string>>;
