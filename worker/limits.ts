// Safe stub, created by T31 and owned by T33 (plan hand-off table): D1 hourly and daily limits.
// Until T33 implements it and deletes __STUB__, every action is allowed.
import type { Env } from "./env.ts";

export const __STUB__ = true;

export const checkLimit: (
  env: Env,
  ip: string,
  action: "img" | "events" | "publish" | "rating",
) => Promise<boolean> = () => Promise.resolve(true);
