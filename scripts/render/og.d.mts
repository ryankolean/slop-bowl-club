// Types for og.mjs. Plain Node loads it through loadRenders() in load.mjs.
import type { Bowl, ProteinFamily } from "../../src/contracts/domain.ts";
export const ART_VERSION: string;
export function renderOgImage(bowl: Bowl, opts?: { title?: string }): Promise<Uint8Array>;
export function renderFallbackImage(family: ProteinFamily | "generic"): Promise<Uint8Array>;
export function renderDefaultOgImage(): Promise<Uint8Array>;
export function seedImages(): Promise<{ key: string; body: Uint8Array }[]>;
