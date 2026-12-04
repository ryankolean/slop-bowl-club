// The link-preview upload (spec: Sharing > Unique-bowl image cache, Upload guards; C11 image
// routes). Once per bowl code and art version: skip codes this browser already stored, HEAD the
// image, and only on 404 render the 1200x630 JPEG, get a Turnstile token and PUT it. A preview over
// the 200 KB cap is re-encoded once at a lower quality, then skipped (the fallback image serves).
// Every failure is silent (console only). Offline, it waits for the connection and tries once more.
import { imageKey } from "../contracts/api.ts";
import { HEADERS, PREVIEW, STORAGE_KEYS } from "../contracts/constants.ts";
import type { Bowl, DerivedBowl } from "../contracts/domain.ts";
import type { StorageAdapter } from "../platform/types.ts";

/** The second, smaller encode for a preview over the cap. */
export const REENCODE_QUALITY = 0.6;
/** Enough codes for any real session; the oldest drop off first. */
export const UPLOADED_MAX = 200;

export type UploadResult =
  | "skipped" // already uploaded from this browser, or uploads are off
  | "stored" // 201
  | "exists" // HEAD 200, or 409 exists
  | "denied" // 403 forbidden: an archetype preview, seeded at deploy
  | "too-large"
  | "no-token"
  | "failed";

export interface UploadDeps {
  fetch: typeof fetch;
  storage: StorageAdapter;
  artVersion: string;
  render: (bowl: Bowl, derived: DerivedBowl) => Promise<Blob>;
  reencode: (jpeg: Blob, quality: number) => Promise<Blob>;
  token: (action: "img", cdata: string) => Promise<string | null>;
  online: () => boolean;
  /** Resolves on the next `online` event. */
  waitOnline: () => Promise<void>;
}

function uploadedList(storage: StorageAdapter): string[] {
  const v = storage.get<unknown>("local", STORAGE_KEYS.local.uploaded);
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

function remember(storage: StorageAdapter, key: string): void {
  const list = uploadedList(storage).filter((k) => k !== key);
  list.push(key);
  storage.set("local", STORAGE_KEYS.local.uploaded, list.slice(-UPLOADED_MAX));
}

class Offline extends Error {}

/** Art versions the server called stale in this session (an old tab after a deploy). */
const staleVersions = new Set<string>();

async function attempt(code: string, bowl: Bowl, derived: DerivedBowl, d: UploadDeps) {
  const key = imageKey(d.artVersion, code);
  if (!d.online()) throw new Offline();
  let head: Response;
  try {
    head = await d.fetch(`/img/${key}`, { method: "HEAD", cache: "no-store" });
  } catch {
    throw new Offline();
  }
  if (head.ok) return "exists";
  if (head.status !== 404) return "failed";

  let jpeg = await d.render(bowl, derived);
  if (jpeg.size > PREVIEW.maxBytes) jpeg = await d.reencode(jpeg, REENCODE_QUALITY);
  if (jpeg.size > PREVIEW.maxBytes) return "too-large";

  const token = await d.token("img", code);
  if (!token) {
    if (!d.online()) throw new Offline();
    return "no-token";
  }

  let put: Response;
  try {
    put = await d.fetch(`/api/img/${key.replace(/\.jpg$/, "")}`, {
      method: "PUT",
      body: jpeg,
      headers: { "Content-Type": "image/jpeg", [HEADERS.turnstileToken]: token },
    });
  } catch {
    throw new Offline();
  }
  if (put.status === 201) return "stored";
  if (put.status === 409) {
    // stale_version means this bundle is old: nothing to remember, a reload fixes it, and until
    // then no upload from it can succeed.
    const body = (await put.json().catch(() => null)) as { error?: { code?: string } } | null;
    if (body?.error?.code === "exists") return "exists";
    if (body?.error?.code === "stale_version") staleVersions.add(d.artVersion);
    return "failed";
  }
  if (put.status === 403) {
    const body = (await put.json().catch(() => null)) as { error?: { code?: string } } | null;
    return body?.error?.code === "forbidden" ? "denied" : "failed";
  }
  return "failed";
}

/** Runs the whole flow; never throws. */
export async function uploadPreview(
  code: string,
  bowl: Bowl,
  derived: DerivedBowl,
  d: UploadDeps,
): Promise<UploadResult> {
  const key = imageKey(d.artVersion, code);
  if (staleVersions.has(d.artVersion) || uploadedList(d.storage).includes(key)) return "skipped";
  for (let tries = 0; ; tries++) {
    try {
      const r = await attempt(code, bowl, derived, d);
      // A too-large preview stays too large for this art version, so it is never redone.
      if (r === "stored" || r === "exists" || r === "denied" || r === "too-large") {
        remember(d.storage, key);
      }
      if (r !== "stored" && r !== "exists") console.warn(`share: preview upload ${r}`);
      return r;
    } catch (err) {
      // Offline mid-upload: one more go once the connection is back (spec, Offline). A drop the
      // browser does not report as offline gets no `online` event, so that retry goes at once.
      if (err instanceof Offline && tries === 0) {
        if (!d.online()) await d.waitOnline();
        continue;
      }
      console.warn("share: preview upload failed", err);
      return "failed";
    }
  }
}
