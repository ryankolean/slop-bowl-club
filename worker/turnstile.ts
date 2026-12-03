// Turnstile siteverify (spec, Security and abuse). turnstileMode is used by /api/health and keeps
// its signature.
import type { Env } from "./env.ts";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
// Cloudflare's documented maximum token length.
const MAX_TOKEN = 2048;
const ALWAYS_PASS = "1x0000000000000000000000000000000AA";

// Cloudflare's published test secrets: always pass, always fail, token already spent.
const TEST_SECRETS = new Set([
  ALWAYS_PASS,
  "2x0000000000000000000000000000000AA",
  "3x0000000000000000000000000000000AA",
]);

// An unset Wrangler secret is undefined at runtime even though Env types it as a string.
function secretOf(env: Env): string {
  const secret = env.TURNSTILE_SECRET as string | undefined;
  return secret ?? "";
}

// Outside production Turnstile always runs on test keys (D7: PR preview hosts cannot all be listed
// on one widget). Production is "test" only when misconfigured, which fails /api/health.
export function turnstileMode(env: Env): "production" | "test" {
  if (env.ENVIRONMENT !== "production") return "test";
  const secret = secretOf(env);
  return secret === "" || TEST_SECRETS.has(secret) ? "test" : "production";
}

type Siteverify = { success?: unknown; hostname?: unknown; action?: unknown; cdata?: unknown };

// true only for a fresh token issued on one of TURNSTILE_HOSTS for this action and cdata. Test
// keys answer with dummy hostname, action and cdata, so in test mode only `success` counts.
// Every error fails closed.
export async function verifyTurnstile(
  env: Env,
  token: string,
  action: string,
  cdata: string,
  remoteip?: string,
): Promise<boolean> {
  if (token === "" || token.length > MAX_TOKEN) return false;
  const test = turnstileMode(env) === "test";
  const secret = env.ENVIRONMENT === "production" ? secretOf(env) : ALWAYS_PASS;
  if (secret === "") return false;
  const form = new FormData();
  form.set("secret", secret);
  form.set("response", token);
  if (remoteip) form.set("remoteip", remoteip);
  try {
    const res = await fetch(SITEVERIFY, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return false;
    const out = await res.json<Siteverify>();
    if (out.success !== true) return false;
    if (test) return true;
    const hosts = env.TURNSTILE_HOSTS.split(",").map((h) => h.trim());
    return (
      typeof out.hostname === "string" &&
      hosts.includes(out.hostname) &&
      out.action === action &&
      out.cdata === cdata
    );
  } catch {
    return false;
  }
}
