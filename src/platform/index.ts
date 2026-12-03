// Contract C10 entry point. A Capacitor build swaps this one module for native adapters.
import type { Platform } from "./types.ts";
import { createWebPlatform } from "./web.ts";

export type * from "./types.ts";

let platform: Platform | undefined;

export function getPlatform(): Platform {
  platform ??= createWebPlatform();
  return platform;
}
