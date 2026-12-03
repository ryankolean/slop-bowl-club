// Image cache API (spec, Sharing: Upload guards; C11 route table and PUT check order).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DENY_KEYS, fallbackKey, imageKey, type ApiError } from "../../src/contracts/api.ts";
import { CAPS, PREVIEW } from "../../src/contracts/constants.ts";
import type { Ingredient } from "../../src/contracts/domain.ts";
import { ART_VERSION } from "../../src/art/version.ts";
import { ARCHETYPES } from "../../src/data/archetypes.ts";
import { ingredientById } from "../../src/data/index.ts";
import { decode, encode } from "../../src/lib/codec.ts";
import type { Env } from "../../worker/env.ts";
import { jpegSize } from "../../worker/api/img.ts";
import { createD1Store } from "../../worker/store/d1.ts";
import { ADMIN, baseEnv, call, migrate, testEnv } from "./helpers.ts";
import { customBowl, customCode, jpeg, mockSiteverify, writeUnsorted } from "./img-fixtures.ts";

const store = () => createD1Store(baseEnv.IMAGES_DB as D1Database);
const PASS = { success: true, hostname: "example.com", action: "test", cdata: "" };

const allow: RateLimit = { limit: () => Promise.resolve({ success: true }) };
const deny: RateLimit = { limit: () => Promise.resolve({ success: false }) };
// The real burst binding counts across tests, so tests pass their own.
const env = (overrides: Partial<Env> = {}): Env => testEnv({ RATE_LIMITER: allow, ...overrides });

function put(
  code: string,
  body: ArrayBuffer | ReadableStream | null = jpeg(),
  opts: { ver?: string; token?: string | null; ip?: string; headers?: Record<string, string> } = {},
): Request {
  const headers = new Headers({ "content-type": "image/jpeg", ...opts.headers });
  const token = opts.token === undefined ? "tok" : opts.token;
  if (token !== null) headers.set("x-turnstile-token", token);
  headers.set("cf-connecting-ip", opts.ip ?? "203.0.113.7");
  return new Request(`http://localhost/api/img/v${opts.ver ?? ART_VERSION}/${code}`, {
    method: "PUT",
    headers,
    body,
    ...(body instanceof ReadableStream ? { duplex: "half" } : {}),
  });
}

async function errorCode(res: Response): Promise<string> {
  return (await res.json<ApiError>()).error.code;
}

const quotaRows = async () =>
  (
    await baseEnv.DB.prepare("SELECT rows_written, images_count, images_bytes FROM quota").all<{
      rows_written: number;
      images_count: number;
      images_bytes: number;
    }>()
  ).results;

const imgUrl = (code: string, ver = ART_VERSION) => `http://localhost/img/v${ver}/${code}.jpg`;

beforeEach(async () => {
  await migrate();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("JPEG frame header parsing", () => {
  it("reads width and height from a baseline or progressive frame header", () => {
    expect(jpegSize(new Uint8Array(jpeg(1200, 630)))).toEqual({ w: 1200, h: 630 });
    expect(jpegSize(new Uint8Array(jpeg(640, 480, 200, 0xc2)))).toEqual({ w: 640, h: 480 });
  });

  it("finds no size without magic bytes, before a frame header, or in a truncated file", () => {
    const png = new Uint8Array(jpeg());
    png.set([0x89, 0x50, 0x4e]);
    expect(jpegSize(png)).toBeNull();
    expect(jpegSize(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 4, 0, 0]))).toBeNull();
    expect(jpegSize(new Uint8Array(jpeg()).subarray(0, 14))).toBeNull();
  });
});

describe("PUT /api/img/v:ver/:code upload guards", () => {
  it("stores a valid upload with 201 and answers HEAD and GET from storage", async () => {
    const { calls } = mockSiteverify(PASS);
    const body = jpeg();
    const res = await call(put(customCode, body), undefined, env());
    expect(res.status).toBe(201);
    expect(calls).toHaveLength(1);
    expect(
      new Uint8Array((await store().get(imageKey(ART_VERSION, customCode))) ?? new ArrayBuffer(0)),
    ).toEqual(new Uint8Array(body));

    const head = await call(imgUrl(customCode), { method: "HEAD" }, env());
    expect(head.status).toBe(200);
    const get = await call(imgUrl(customCode), undefined, env());
    expect(get.status).toBe(200);
    expect(get.headers.get("content-type")).toBe("image/jpeg");
    expect(get.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(new Uint8Array(await get.arrayBuffer())).toEqual(new Uint8Array(body));
  });

  it("first write wins: a second upload is 409 exists and the stored bytes stay", async () => {
    mockSiteverify(PASS);
    const first = jpeg(1200, 630, 2000);
    expect((await call(put(customCode, first), undefined, env())).status).toBe(201);
    const res = await call(put(customCode, jpeg(1200, 630, 3000)), undefined, env());
    expect(res.status).toBe(409);
    expect(await errorCode(res)).toBe("exists");
    expect((await store().get(imageKey(ART_VERSION, customCode)))?.byteLength).toBe(2000);
  });

  it("rejects a version that is not the current ART_VERSION with 409 stale_version", async () => {
    const res = await call(put(customCode, jpeg(), { ver: `${ART_VERSION}old` }), undefined, env());
    expect(res.status).toBe(409);
    expect(await errorCode(res)).toBe("stale_version");
  });

  it("rejects a code that does not decode with 400 invalid_code", async () => {
    for (const code of ["!!!", "AAAA", `${customCode}A`]) {
      const res = await call(put(code), undefined, env());
      expect(res.status, code).toBe(400);
      expect(await errorCode(res)).toBe("invalid_code");
    }
  });

  it("rejects a code with a retired item with 400 invalid_code, though it still decodes", async () => {
    const item = ingredientById(customBowl.veg[0]?.id ?? "") as Ingredient;
    item.retired = true;
    try {
      expect(decode(customCode).ok).toBe(true);
      const res = await call(put(customCode), undefined, env());
      expect(res.status).toBe(400);
      expect(await errorCode(res)).toBe("invalid_code");
    } finally {
      delete item.retired;
    }
  });

  it("rejects a decodable code that is not canonical with 400 not_canonical", async () => {
    const bowl = { ...customBowl, sauces: customBowl.sauces.map((s) => [...s].reverse()) };
    expect(writeUnsorted(customBowl)).toBe(customCode);
    const unsorted = writeUnsorted(bowl);
    expect(unsorted).not.toBe(customCode);
    expect(decode(unsorted).ok).toBe(true);
    const res = await call(put(unsorted), undefined, env());
    expect(res.status).toBe(400);
    expect(await errorCode(res)).toBe("not_canonical");
  });

  it("refuses every archetype key with 403 forbidden, so seeded previews cannot be replaced", async () => {
    const fetchSpy = mockSiteverify(PASS).spy;
    for (const a of ARCHETYPES) {
      const code = encode(a.bowl);
      expect(DENY_KEYS(ART_VERSION).has(imageKey(ART_VERSION, code))).toBe(true);
      const res = await call(put(code), undefined, env());
      expect(res.status, a.slug).toBe(403);
      expect(await errorCode(res)).toBe("forbidden");
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects a declared Content-Length over 200 KB with 413 before reading the body", async () => {
    const res = await call(
      put(customCode, jpeg(), { headers: { "content-length": String(PREVIEW.maxBytes + 1) } }),
      undefined,
      env(),
    );
    expect(res.status).toBe(413);
    expect(await errorCode(res)).toBe("too_large");
  });

  it("rejects a streamed body over 200 KB with 413 even without Content-Length", async () => {
    const big = new Uint8Array(jpeg(1200, 630, PREVIEW.maxBytes + 1));
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        for (let i = 0; i < big.length; i += 50_000) c.enqueue(big.slice(i, i + 50_000));
        c.close();
      },
    });
    const res = await call(put(customCode, stream), undefined, env());
    expect(res.status).toBe(413);
    expect(await errorCode(res)).toBe("too_large");
  });

  it("accepts exactly 200 KB", async () => {
    mockSiteverify(PASS);
    const res = await call(put(customCode, jpeg(1200, 630, PREVIEW.maxBytes)), undefined, env());
    expect(res.status).toBe(201);
  });

  it("rejects non-JPEG bytes and a JPEG that is not 1200x630 with 400 bad_image", async () => {
    const png = new Uint8Array(jpeg());
    png.set([0x89, 0x50, 0x4e, 0x47]);
    for (const body of [png.buffer, jpeg(1080, 1080), jpeg(630, 1200), new ArrayBuffer(0)]) {
      const res = await call(put(customCode, body), undefined, env());
      expect(res.status).toBe(400);
      expect(await errorCode(res)).toBe("bad_image");
    }
  });

  it("answers 429 rate_limited when the per-minute burst binding refuses", async () => {
    const fetchSpy = mockSiteverify(PASS).spy;
    const res = await call(put(customCode), undefined, env({ RATE_LIMITER: deny }));
    expect(res.status).toBe(429);
    expect(await errorCode(res)).toBe("rate_limited");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("answers 429 rate_limited after 30 uploads in an hour from one client", async () => {
    mockSiteverify(PASS);
    const hour = Math.floor(Date.now() / 3_600_000);
    const res0 = await call(put(customCode, jpeg(), { ip: "198.51.100.9" }), undefined, env());
    expect(res0.status).toBe(201);
    await baseEnv.DB.prepare("UPDATE limits SET count = 30 WHERE hour = ?1").bind(hour).run();
    const res = await call(put(customCode, jpeg(), { ip: "198.51.100.9" }), undefined, env());
    expect(res.status).toBe(429);
    expect(await errorCode(res)).toBe("rate_limited");
  });

  it("answers 403 turnstile_failed without a token, without calling siteverify", async () => {
    const fetchSpy = mockSiteverify(PASS).spy;
    for (const token of [null, ""]) {
      const res = await call(put(customCode, jpeg(), { token }), undefined, env());
      expect(res.status).toBe(403);
      expect(await errorCode(res)).toBe("turnstile_failed");
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("answers 403 turnstile_failed when siteverify says no", async () => {
    mockSiteverify({ success: false, "error-codes": ["timeout-or-duplicate"] });
    const res = await call(put(customCode), undefined, env());
    expect(res.status).toBe(403);
    expect(await errorCode(res)).toBe("turnstile_failed");
    expect(await store().has(imageKey(ART_VERSION, customCode))).toBe(false);
  });

  it("in production checks the action is img and cdata is the code", async () => {
    const prod = env({
      ENVIRONMENT: "production",
      TURNSTILE_SECRET: "0x4AAAAAAAnotATestSecretAtAll000000",
      TURNSTILE_HOSTS: "slop.example",
    });
    const ok = { success: true, hostname: "slop.example", action: "img", cdata: customCode };
    for (const bad of [{ action: "publish" }, { cdata: "other" }, { hostname: "evil.example" }]) {
      vi.restoreAllMocks();
      mockSiteverify({ ...ok, ...bad });
      const res = await call(put(customCode), undefined, prod);
      expect(res.status, JSON.stringify(bad)).toBe(403);
      expect(await errorCode(res)).toBe("turnstile_failed");
    }
    vi.restoreAllMocks();
    const { calls } = mockSiteverify(ok);
    expect((await call(put(customCode), undefined, prod)).status).toBe(201);
    expect(calls[0]?.form.get("response")).toBe("tok");
  });

  it("answers 507 quota_exceeded at 30,000 stored objects and stores nothing", async () => {
    mockSiteverify(PASS);
    const today = new Date().toISOString().slice(0, 10);
    await baseEnv.DB.prepare(
      "INSERT INTO quota (day, rows_written, images_count, images_bytes) VALUES (?1, 0, ?2, 0)",
    )
      .bind(today, CAPS.imageObjects)
      .run();
    const res = await call(put(customCode), undefined, env());
    expect(res.status).toBe(507);
    expect(await errorCode(res)).toBe("quota_exceeded");
    expect(await store().has(imageKey(ART_VERSION, customCode))).toBe(false);
  });

  it("charges the quota exactly once for a stored upload", async () => {
    mockSiteverify(PASS);
    expect((await call(put(customCode, jpeg(1200, 630, 4321)), undefined, env())).status).toBe(201);
    expect(await quotaRows()).toEqual([{ rows_written: 3, images_count: 1, images_bytes: 4321 }]);
  });

  it("leaves the quota unchanged when uploads repeat an existing key", async () => {
    mockSiteverify(PASS);
    expect((await call(put(customCode, jpeg(1200, 630, 4321)), undefined, env())).status).toBe(201);
    const before = await quotaRows();
    for (let i = 0; i < 5; i++) {
      const res = await call(put(customCode, jpeg(1200, 630, 9000)), undefined, env());
      expect(res.status).toBe(409);
      expect(await errorCode(res)).toBe("exists");
    }
    expect(await quotaRows()).toEqual(before);
  });

  it("refunds the charge when another upload wins the race after the existence check", async () => {
    mockSiteverify(PASS);
    const images = baseEnv.IMAGES_DB as D1Database;
    await createD1Store(images).putIfAbsent(imageKey(ART_VERSION, customCode), jpeg());
    // The existence check misses the row, as if the other upload landed just after it.
    const racing = {
      prepare: (sql: string) =>
        sql.startsWith("SELECT 1 FROM images")
          ? { bind: () => ({ first: () => Promise.resolve(null) }) }
          : images.prepare(sql),
    } as unknown as D1Database;
    const res = await call(put(customCode), undefined, env({ IMAGES_DB: racing }));
    expect(res.status).toBe(409);
    expect(await errorCode(res)).toBe("exists");
    expect(await quotaRows()).toEqual([{ rows_written: 0, images_count: 0, images_bytes: 0 }]);
  });

  it("runs the guards in the C11 order: version before code before size", async () => {
    const res = await call(put("!!!", jpeg(1, 1), { ver: "zzz" }), undefined, env());
    expect(await errorCode(res)).toBe("stale_version");
    const res2 = await call(put("!!!", jpeg(1, 1)), undefined, env());
    expect(await errorCode(res2)).toBe("invalid_code");
  });
});

describe("GET and HEAD /img/v:ver/:code.jpg", () => {
  const family = ingredientById(customBowl.protein[0]?.id ?? "")?.family ?? "poultry";

  async function seed(key: string, n: number): Promise<void> {
    await store().putIfAbsent(key, jpeg(1200, 630, n));
  }

  it("HEAD answers 404 when nothing is stored, even with a fallback seeded", async () => {
    await seed(fallbackKey(ART_VERSION, "generic"), 500);
    await seed(fallbackKey(ART_VERSION, family), 600);
    const res = await call(imgUrl(customCode), { method: "HEAD" }, env());
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("GET serves the protein family fallback with a short cache", async () => {
    await seed(fallbackKey(ART_VERSION, "generic"), 500);
    await seed(fallbackKey(ART_VERSION, family), 600);
    const res = await call(imgUrl(customCode), undefined, env());
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("public, max-age=300");
    expect((await res.arrayBuffer()).byteLength).toBe(600);
  });

  it("GET serves the generic fallback for an invalid code or a stale version", async () => {
    await seed(fallbackKey(ART_VERSION, "generic"), 500);
    await seed(fallbackKey(ART_VERSION, family), 600);
    for (const url of [imgUrl("!!!"), imgUrl(customCode, `${ART_VERSION}old`)]) {
      const res = await call(url, undefined, env());
      expect(res.status).toBe(200);
      expect((await res.arrayBuffer()).byteLength).toBe(500);
    }
  });

  it("GET falls back to generic when the family fallback is missing", async () => {
    await seed(fallbackKey(ART_VERSION, "generic"), 500);
    const res = await call(imgUrl(customCode), undefined, env());
    expect((await res.arrayBuffer()).byteLength).toBe(500);
  });

  it("GET answers 404 not_found, no-store, when no fallback is seeded yet", async () => {
    const res = await call(imgUrl(customCode), undefined, env());
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await errorCode(res)).toBe("not_found");
  });

  it("serves a seeded archetype preview", async () => {
    const code = encode(ARCHETYPES[1]?.bowl ?? customBowl);
    await seed(imageKey(ART_VERSION, code), 777);
    const res = await call(imgUrl(code), undefined, env());
    expect((await res.arrayBuffer()).byteLength).toBe(777);
    expect((await call(imgUrl(code), { method: "HEAD" }, env())).status).toBe(200);
  });
});

describe("DELETE /api/img/v:ver/:code (admin)", () => {
  const del = (key: string | null) =>
    new Request(`http://localhost/api/img/v${ART_VERSION}/${customCode}`, {
      method: "DELETE",
      headers: key === null ? {} : { "x-admin-key": key },
    });

  it("fails closed with 503 when the admin secret is unset", async () => {
    await store().putIfAbsent(imageKey(ART_VERSION, customCode), jpeg());
    const res = await call(del(ADMIN), undefined, env({ ADMIN_KEY: "" }));
    expect(res.status).toBe(503);
    expect(await store().has(imageKey(ART_VERSION, customCode))).toBe(true);
  });

  it("answers 401 unauthorized without the key or with a wrong one", async () => {
    await store().putIfAbsent(imageKey(ART_VERSION, customCode), jpeg());
    for (const key of [null, "wrong"]) {
      const res = await call(del(key), undefined, env());
      expect(res.status).toBe(401);
      expect(await errorCode(res)).toBe("unauthorized");
    }
    expect(await store().has(imageKey(ART_VERSION, customCode))).toBe(true);
  });

  it("deletes the stored image with 204 no-store", async () => {
    await store().putIfAbsent(imageKey(ART_VERSION, customCode), jpeg());
    const res = await call(del(ADMIN), undefined, env());
    expect(res.status).toBe(204);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await store().has(imageKey(ART_VERSION, customCode))).toBe(false);
  });
});
