// Image cache API (spec, Sharing: unique-bowl image cache and Upload guards; C11 route table and PUT
// check order). Cheap, I/O-free checks run first so a bad upload costs almost no CPU.
import type { Bowl, ProteinFamily } from "../../src/contracts/domain.ts";
import { DENY_KEYS, fallbackKey, imageKey } from "../../src/contracts/api.ts";
import { HEADERS, PREVIEW } from "../../src/contracts/constants.ts";
import { ART_VERSION } from "../../src/art/version.ts";
import { componentById, ingredientById } from "../../src/data/index.ts";
import { decode, encode } from "../../src/lib/codec.ts";
import type { Env } from "../env.ts";
import { apiError } from "../headers.ts";
import { checkLimit, ipBucket } from "../limits.ts";
import { chargeQuota, refundQuota } from "../quota.ts";
import type { Params } from "../router.ts";
import { imageStore } from "../store/d1.ts";
import { verifyTurnstile } from "../turnstile.ts";
import { checkAdmin } from "./admin-img.ts";

const IMMUTABLE = "public, max-age=31536000, immutable";
const FALLBACK_CACHE = "public, max-age=300";
// An upload writes a limits row, the quota row and the image row.
const UPLOAD_ROWS = 3;

// Built once per isolate: encoding the 12 archetypes is the only real work here.
let denyKeys: Set<string> | undefined;
const isDenied = (key: string): boolean => (denyKeys ??= DENY_KEYS(ART_VERSION)).has(key);

const jpegResponse = (body: ArrayBuffer | null, cache: string, status = 200): Response =>
  new Response(body, {
    status,
    headers: { "content-type": "image/jpeg", "cache-control": cache },
  });

// The decoded bowl for a current-version code, or null.
function bowlOf(ver: string, code: string): Bowl | null {
  if (ver !== ART_VERSION) return null;
  const r = decode(code);
  return r.ok ? r.bowl : null;
}

// decode() keeps retired items so old links still render; a new upload for one is refused.
function hasRetired(bowl: Bowl): boolean {
  const picks = [...bowl.base, ...bowl.protein, ...bowl.veg];
  return (
    picks.some((p) => ingredientById(p.id)?.retired === true) ||
    bowl.sauces.some((s) => s.some((id) => componentById(id)?.retired === true))
  );
}

export async function getImage(_request: Request, env: Env, params: Params): Promise<Response> {
  const ver = params["ver"] ?? "";
  const code = params["code"] ?? "";
  const store = imageStore(env);
  const bowl = bowlOf(ver, code);
  if (bowl) {
    const stored = await store.get(imageKey(ver, code));
    if (stored) return jpegResponse(stored, IMMUTABLE);
  }
  const first = bowl?.protein[0];
  const family: ProteinFamily | undefined = first ? ingredientById(first.id)?.family : undefined;
  const keys = family ? [family, "generic" as const] : ["generic" as const];
  for (const f of keys) {
    const fallback = await store.get(fallbackKey(ART_VERSION, f));
    if (fallback) return jpegResponse(fallback, FALLBACK_CACHE);
  }
  return apiError(404, "not_found", "No image yet.");
}

// 200 only for a stored image, never the fallback, so the client knows to upload.
export async function headImage(_request: Request, env: Env, params: Params): Promise<Response> {
  const ver = params["ver"] ?? "";
  const code = params["code"] ?? "";
  if (bowlOf(ver, code) && (await imageStore(env).has(imageKey(ver, code)))) {
    return jpegResponse(null, IMMUTABLE);
  }
  return apiError(404, "not_found", "No image yet.");
}

// Reads at most `max + 1` bytes, so a chunked body without Content-Length cannot be buffered whole.
async function readBounded(request: Request, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!request.body) return new Uint8Array(0);
  const reader = (request.body as ReadableStream<Uint8Array>).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}

// Width and height from the first SOFn frame header, or null when the bytes are not a JPEG with
// one before the scan data.
export function jpegSize(b: Uint8Array): { w: number; h: number } | null {
  if (b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  let i = 2;
  while (i + 3 < b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1] ?? 0;
    // Fill bytes before a marker.
    if (marker === 0xff) {
      i++;
      continue;
    }
    // Standalone markers carry no length.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    const len = ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0);
    const isSof = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isSof) {
      if (i + 8 >= b.length || len < 7) return null;
      const h = ((b[i + 5] ?? 0) << 8) | (b[i + 6] ?? 0);
      const w = ((b[i + 7] ?? 0) << 8) | (b[i + 8] ?? 0);
      return { w, h };
    }
    if (len < 2) return null;
    i += 2 + len;
  }
  return null;
}

export async function putImage(request: Request, env: Env, params: Params): Promise<Response> {
  const ver = params["ver"] ?? "";
  const code = params["code"] ?? "";
  if (ver !== ART_VERSION) {
    return apiError(409, "stale_version", "This page is out of date. Reload to update.");
  }
  const decoded = decode(code);
  if (!decoded.ok || hasRetired(decoded.bowl)) {
    return apiError(400, "invalid_code", "That bowl code is not valid.");
  }
  if (encode(decoded.bowl) !== code) {
    return apiError(400, "not_canonical", "That bowl code is not in canonical form.");
  }
  const key = imageKey(ver, code);
  if (isDenied(key)) return apiError(403, "forbidden", "Archetype previews are seeded.");

  const tooLarge = () => apiError(413, "too_large", `At most ${PREVIEW.maxBytes} bytes.`);
  if (Number(request.headers.get("content-length") ?? 0) > PREVIEW.maxBytes) return tooLarge();
  const bytes = await readBounded(request, PREVIEW.maxBytes);
  if (!bytes) return tooLarge();
  const size = jpegSize(bytes);
  if (!size || size.w !== PREVIEW.w || size.h !== PREVIEW.h) {
    return apiError(400, "bad_image", `Send a ${PREVIEW.w}x${PREVIEW.h} JPEG.`);
  }

  const ip = request.headers.get("cf-connecting-ip") ?? "";
  const tooMany = () => apiError(429, "rate_limited", "Slow down a little.");
  const burst = await env.RATE_LIMITER.limit({ key: `${ipBucket(ip)}:img` });
  if (!burst.success) return tooMany();
  if (!(await checkLimit(env, ip, "img"))) return tooMany();

  const token = request.headers.get(HEADERS.turnstileToken) ?? "";
  if (!(await verifyTurnstile(env, token, "img", code, ip || undefined))) {
    return apiError(403, "turnstile_failed", "The bot check failed.");
  }

  // Only a stored image may count against the caps, or repeat uploads of an existing key could
  // fill the quota for everyone. The two databases cannot share a batch, so: skip existing keys
  // before charging, charge (the cap gate), then refund if another upload won the race.
  const store = imageStore(env);
  const exists = () => apiError(409, "exists", "That bowl already has a preview.");
  if (await store.has(key)) return exists();
  const image = { bytes: bytes.byteLength };
  const now = Date.now();
  if ((await chargeQuota(env, UPLOAD_ROWS, image, now)) === "drop") {
    return apiError(507, "quota_exceeded", "Image storage is full for now.");
  }
  // readBounded sizes its buffer exactly, so the whole buffer is the image.
  if ((await store.putIfAbsent(key, bytes.buffer)) === "exists") {
    await refundQuota(env, UPLOAD_ROWS, image, now);
    return exists();
  }
  return new Response(null, { status: 201, headers: { "cache-control": "no-store" } });
}

export async function deleteImage(request: Request, env: Env, params: Params): Promise<Response> {
  const admin = await checkAdmin(request, env);
  if (admin === "unset") return apiError(503, "internal", "Admin key is not configured.");
  if (admin === "unauthorized") return apiError(401, "unauthorized", "Missing or wrong admin key.");
  await imageStore(env).delete(imageKey(params["ver"] ?? "", params["code"] ?? ""));
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
