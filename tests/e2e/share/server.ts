// T36: the share harness page (tests/e2e/share/) on its own Vite dev server, a fake Turnstile
// script, and a stand-in for the C11 image routes. Shared by preview-upload.spec.ts and
// degraded.spec.ts. The e2e Worker runs on migrated local D1 (T02b), but these tests need to set
// which keys are stored or deny-listed and to see each upload's bytes, so the routes are stubbed
// here to the C11 contract; the Worker side of C11 is covered in tests/worker/img.test.ts.
import type { Page, Route } from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";
import { HEADERS, PREVIEW } from "../../../src/contracts/constants.ts";

export const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js*";
export const TEST_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";

/** An invisible widget that answers with Cloudflare's dummy test token and records each request. */
export const FAKE_TURNSTILE = `
  window.__turnstile = [];
  window.turnstile = {
    render(el, o) { el.__o = o; window.__turnstile.push({ action: o.action, cdata: o.cData, sitekey: o.sitekey }); return "w" + window.__turnstile.length; },
    execute(el) { setTimeout(() => el.__o.callback(${JSON.stringify(TEST_TOKEN)}), 10); },
    remove() {},
  };
`;

export async function startHarness(): Promise<{ server: ViteDevServer; url: string }> {
  const server = await createServer({
    logLevel: "error",
    server: { host: "127.0.0.1", port: 5191, strictPort: false },
    // No dependency discovery: a mid-test optimize would reload the page.
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  await server.listen();
  const base = server.resolvedUrls?.local[0];
  if (!base) throw new Error("no harness url");
  return { server, url: new URL("tests/e2e/share/harness.html", base).href };
}

export async function openHarness(page: Page, url: string, turnstile: "fake" | "blocked") {
  await page.route(TURNSTILE_SCRIPT, (route) =>
    turnstile === "fake"
      ? route.fulfill({ contentType: "text/javascript", body: FAKE_TURNSTILE })
      : route.abort("blockedbyclient"),
  );
  await page.goto(url);
  await page.waitForFunction("window.shareHarnessReady === true");
}

export type Seen = { method: string; path: string; status: number | null }[];

/** Width and height from a baseline JPEG's SOF0 header, or null when it is not one. */
function jpegSize(b: Buffer): { w: number; h: number } | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length && b[i] === 0xff) {
    const marker = b[i + 1] ?? 0;
    if (marker >= 0xc0 && marker <= 0xc2)
      return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

const json = (route: Route, status: number, code: string) =>
  route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify({ error: { code, message: code } }),
  });

/**
 * The C11 image routes for one page: HEAD answers 200 only for a stored key, and PUT stores a
 * 1200x630 JPEG under the cap that carries the test token (201), refuses a deny-listed key (403
 * forbidden) and a stored one (409 exists). `stored` may be shared between pages, like the bucket.
 */
export async function fakeImageApi(
  page: Page,
  stored: Set<string>,
  denied: ReadonlySet<string> = new Set(),
): Promise<Seen> {
  const seen: Seen = [];
  const log = (method: string, path: string, status: number | null) => {
    seen.push({ method, path, status });
    return status;
  };
  await page.route(/\/img\/v[^/]+\/[^/]+\.jpg$/, (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const key = path.replace(/^\/img\//, "");
    if (req.method() !== "HEAD") return route.fallback();
    const status = stored.has(key) ? 200 : 404;
    log("HEAD", path, status);
    return route.fulfill({ status, contentType: "image/jpeg", body: "" });
  });
  await page.route(/\/api\/img\/v[^/]+\/[^/]+$/, (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const key = `${path.replace(/^\/api\/img\//, "")}.jpg`;
    if (req.method() !== "PUT") return route.fallback();
    // Playwright's WebKit does not expose a Blob request body, so the bytes are checked where the
    // engine shows them (Chromium) and the headers everywhere.
    const body = req.postDataBuffer();
    if (body) {
      const size = jpegSize(body);
      if (body.length > PREVIEW.maxBytes)
        return json(route, log("PUT", path, 413) ?? 413, "too_large");
      if (!size || size.w !== PREVIEW.w || size.h !== PREVIEW.h) {
        return json(route, log("PUT", path, 400) ?? 400, "bad_image");
      }
    }
    if (req.headers()["content-type"] !== "image/jpeg") {
      return json(route, log("PUT", path, 400) ?? 400, "bad_image");
    }
    if (denied.has(key)) return json(route, log("PUT", path, 403) ?? 403, "forbidden");
    if (req.headers()[HEADERS.turnstileToken.toLowerCase()] !== TEST_TOKEN) {
      return json(route, log("PUT", path, 403) ?? 403, "turnstile_failed");
    }
    if (stored.has(key)) return json(route, log("PUT", path, 409) ?? 409, "exists");
    stored.add(key);
    log("PUT", path, 201);
    return route.fulfill({ status: 201, body: "" });
  });
  page.on("requestfailed", (req) => {
    const path = new URL(req.url()).pathname;
    if (/^\/(api\/)?img\//.test(path)) seen.push({ method: req.method(), path, status: null });
  });
  return seen;
}
