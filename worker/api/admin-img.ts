// Admin seed route, PUT /api/admin/img/:key (C11). `npm run seed` in the deploy job writes the
// archetype previews and the family fallbacks here, because wrangler cannot write large blobs.
import { DENY_KEYS, fallbackKey } from "../../src/contracts/api.ts";
import { PREVIEW, PROTEIN_FAMILIES } from "../../src/contracts/constants.ts";
import { ART_VERSION } from "../../src/art/version.ts";
import type { Env } from "../env.ts";
import { apiError } from "../headers.ts";
import { chargeQuota } from "../quota.ts";
import { imageStore } from "../store/d1.ts";

const encoder = new TextEncoder();
const digest = (s: string): Promise<ArrayBuffer> =>
  crypto.subtle.digest("SHA-256", encoder.encode(s));

// Constant time: both sides are hashed to equal length first. Fails closed when the secret is unset.
export async function checkAdmin(
  request: Request,
  env: Env,
): Promise<"ok" | "unset" | "unauthorized"> {
  // An unset Wrangler secret is undefined at runtime even though Env types it as a string.
  const secret = (env.ADMIN_KEY as string | undefined) ?? "";
  if (secret === "") return "unset";
  const given = request.headers.get("x-admin-key") ?? "";
  const [a, b] = await Promise.all([digest(given), digest(secret)]);
  return crypto.subtle.timingSafeEqual(a, b) ? "ok" : "unauthorized";
}

// Built once per isolate: encoding the 12 archetypes is the only real work here.
let seedKeys: Set<string> | undefined;
function isSeedKey(key: string): boolean {
  seedKeys ??= new Set([
    ...DENY_KEYS(ART_VERSION),
    ...[...PROTEIN_FAMILIES, "generic" as const].map((f) => fallbackKey(ART_VERSION, f)),
  ]);
  return seedKeys.has(key);
}

export async function seedImage(request: Request, env: Env, key: string): Promise<Response> {
  const admin = await checkAdmin(request, env);
  if (admin === "unset") return apiError(503, "internal", "Admin key is not configured.");
  if (admin === "unauthorized") return apiError(401, "unauthorized", "Missing or wrong admin key.");
  if (!isSeedKey(key)) return apiError(403, "forbidden", "Only archetype and fallback images.");
  const tooLarge = () => apiError(413, "too_large", `At most ${PREVIEW.maxBytes} bytes.`);
  if (Number(request.headers.get("content-length") ?? 0) > PREVIEW.maxBytes) return tooLarge();
  const jpeg = await request.arrayBuffer();
  if (jpeg.byteLength > PREVIEW.maxBytes) return tooLarge();

  // Upsert: a reseed after an art change replaces the image; only a new key adds to the quota.
  const store = imageStore(env);
  if ((await store.putIfAbsent(key, jpeg)) === "exists") {
    await store.delete(key);
    await store.putIfAbsent(key, jpeg);
  } else {
    await chargeQuota(env, 1, { bytes: jpeg.byteLength });
  }
  return new Response(null, { status: 201, headers: { "cache-control": "no-store" } });
}
