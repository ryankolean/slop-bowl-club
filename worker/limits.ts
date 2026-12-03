// Hourly and daily write limits in the D1 `limits` table (spec, Security and abuse). Keys are an
// HMAC of the client IP (IPv6 by /64), so no raw address is stored.
import { RATE_LIMITS } from "../src/contracts/constants.ts";
import type { Env } from "./env.ts";

export type LimitAction = "img" | "events" | "publish" | "rating";

const HOUR_MS = 3_600_000;

// No daily cap is the same as a daily cap the hourly one can never reach.
const LIMITS: Readonly<Record<LimitAction, { perHour: number; perDay: number }>> = {
  img: RATE_LIMITS.images,
  events: { perHour: RATE_LIMITS.eventBatches.perHour, perDay: Infinity },
  publish: { perHour: RATE_LIMITS.publishes.perHour, perDay: Infinity },
  rating: { perHour: RATE_LIMITS.ratings.perHour, perDay: Infinity },
};

// IPv6 clients usually own a whole /64, so they share one bucket. IPv4 is kept as is.
export function ipBucket(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head = "", tail] = ip.toLowerCase().split("::");
  const groups = (s: string): string[] =>
    s === "" ? [] : s.split(":").flatMap((g) => (g.includes(".") ? ["0", "0"] : [g]));
  const left = groups(head);
  const right = tail === undefined ? [] : groups(tail);
  const full =
    tail === undefined
      ? left
      : [...left, ...Array<string>(8 - left.length - right.length).fill("0"), ...right];
  return `${full
    .slice(0, 4)
    .map((g) => (parseInt(g, 16) || 0).toString(16))
    .join(":")}::/64`;
}

const encoder = new TextEncoder();
let hmac: { secret: string; key: Promise<CryptoKey> } | undefined;

async function hashIp(secret: string, ip: string): Promise<string> {
  if (hmac?.secret !== secret) {
    const key = crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    hmac = { secret, key };
  }
  const sig = new Uint8Array(
    await crypto.subtle.sign("HMAC", await hmac.key, encoder.encode(ipBucket(ip))),
  );
  // 16 bytes is plenty to keep buckets apart, and keeps the table small.
  return btoa(String.fromCharCode(...sig.subarray(0, 16)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

// One conditional upsert: the current hour is counted only while both the hour and the last 24 h
// are under the limit, so refused attempts never use up a client's allowance.
const UPSERT = `
INSERT INTO limits (key, hour, count)
SELECT ?1, ?2, 1
WHERE (SELECT COALESCE(SUM(count), 0) FROM limits WHERE key = ?1 AND hour > ?2 - 24) < ?4
ON CONFLICT (key, hour) DO UPDATE SET count = count + 1
WHERE limits.count < ?3
  AND (SELECT COALESCE(SUM(count), 0) FROM limits WHERE key = ?1 AND hour > ?2 - 24) < ?4`;

// true when the write may go ahead. Fails closed when the HMAC secret is unset.
export async function checkLimit(
  env: Env,
  ip: string,
  action: LimitAction,
  now = Date.now(),
): Promise<boolean> {
  // An unset Wrangler secret is undefined at runtime even though Env types it as a string.
  const secret = (env.HMAC_KEY as string | undefined) ?? "";
  if (secret === "") return false;
  const { perHour, perDay } = LIMITS[action];
  const key = `${await hashIp(secret, ip)}:${action}`;
  const hour = Math.floor(now / HOUR_MS);
  const res = await env.DB.prepare(UPSERT)
    .bind(key, hour, perHour, Number.isFinite(perDay) ? perDay : Number.MAX_SAFE_INTEGER)
    .run();
  return res.meta.changes === 1;
}
