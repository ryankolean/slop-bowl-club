// Safe stub, created by T31 and owned by T33 (plan hand-off table). verifyTurnstile fails closed
// until T33 implements siteverify; turnstileMode is used by /api/health and keeps its signature.
import type { Env } from "./env.ts";

export const __STUB__ = true;

// Cloudflare's published test secrets: always pass, always fail, token already spent.
const TEST_SECRETS = new Set([
  "1x0000000000000000000000000000000AA",
  "2x0000000000000000000000000000000AA",
  "3x0000000000000000000000000000000AA",
]);

// Outside production Turnstile always runs on test keys (D7: PR preview hosts cannot all be listed
// on one widget). Production is "test" only when misconfigured, which fails /api/health.
export function turnstileMode(env: Env): "production" | "test" {
  if (env.ENVIRONMENT !== "production") return "test";
  // An unset Wrangler secret is undefined at runtime even though Env types it as a string.
  const secret = (env.TURNSTILE_SECRET as string | undefined) ?? "";
  return secret === "" || TEST_SECRETS.has(secret) ? "test" : "production";
}

export const verifyTurnstile: (
  env: Env,
  token: string,
  action: string,
  cdata: string,
) => Promise<boolean> = () => Promise.resolve(false);
