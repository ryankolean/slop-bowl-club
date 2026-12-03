// Admin seed route PUT /api/admin/img/:key (C11): archetype and fallback keys only, upsert.
import { beforeEach, describe, expect, it } from "vitest";
import { DENY_KEYS, fallbackKey, imageKey, type ApiError } from "../../src/contracts/api.ts";
import { PREVIEW } from "../../src/contracts/constants.ts";
import { ART_VERSION } from "../../src/art/version.ts";
import { createD1Store } from "../../worker/store/d1.ts";
import { ADMIN, baseEnv, call, migrate, testEnv } from "./helpers.ts";

const jpeg = (n: number, fill = 1): ArrayBuffer => {
  const b = new Uint8Array(n).fill(fill);
  b.set([0xff, 0xd8, 0xff]);
  return b.buffer;
};

const archetypeKey = [...DENY_KEYS(ART_VERSION)][0] ?? "";
const store = () => createD1Store(baseEnv.IMAGES_DB as D1Database);

function put(key: string, body: ArrayBuffer, adminKey: string | null = ADMIN): Request {
  const headers = new Headers({ "content-type": "image/jpeg" });
  if (adminKey !== null) headers.set("x-admin-key", adminKey);
  return new Request(`http://localhost/api/admin/img/${key}`, { method: "PUT", headers, body });
}

async function codeOf(res: Response): Promise<string> {
  return (await res.json<ApiError>()).error.code;
}

beforeEach(migrate);

describe("PUT /api/admin/img/:key", () => {
  it("fails closed with 503 when the admin secret is unset", async () => {
    const res = await call(put(archetypeKey, jpeg(10)), undefined, testEnv({ ADMIN_KEY: "" }));
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await store().has(archetypeKey)).toBe(false);
  });

  it("answers 401 unauthorized without the key or with a wrong one", async () => {
    for (const key of [null, "wrong", `${ADMIN}x`, ""]) {
      const res = await call(put(archetypeKey, jpeg(10), key));
      expect(res.status, String(key)).toBe(401);
      expect(await codeOf(res)).toBe("unauthorized");
    }
    expect(await store().has(archetypeKey)).toBe(false);
  });

  it("answers 403 forbidden for a key that is not an archetype or fallback image", async () => {
    for (const key of [
      imageKey(ART_VERSION, "notAnArchetype"),
      fallbackKey("00000000", "generic"),
      `v${ART_VERSION}/fallback/unicorn.jpg`,
    ]) {
      const res = await call(put(key, jpeg(10)));
      expect(res.status, key).toBe(403);
      expect(await codeOf(res)).toBe("forbidden");
    }
  });

  it("answers 413 too_large above the preview size cap", async () => {
    const res = await call(put(archetypeKey, jpeg(PREVIEW.maxBytes + 1)));
    expect(res.status).toBe(413);
    expect(await codeOf(res)).toBe("too_large");
    expect(await store().has(archetypeKey)).toBe(false);
  });

  it("stores an archetype image with 201 and replaces it on a second seed", async () => {
    expect(archetypeKey).toMatch(new RegExp(`^v${ART_VERSION}/.+\\.jpg$`));
    const first = await call(put(archetypeKey, jpeg(PREVIEW.maxBytes, 1)));
    expect(first.status).toBe(201);
    expect(first.headers.get("cache-control")).toBe("no-store");
    const second = await call(put(archetypeKey, jpeg(20, 2)));
    expect(second.status).toBe(201);
    const stored = await store().get(archetypeKey);
    expect(stored?.byteLength).toBe(20);
    expect(new Uint8Array(stored ?? new ArrayBuffer(0))[5]).toBe(2);
  });

  it("stores every family fallback and the generic one", async () => {
    for (const family of ["poultry", "eggs-dairy", "generic"] as const) {
      const key = fallbackKey(ART_VERSION, family);
      expect((await call(put(key, jpeg(30)))).status, key).toBe(201);
      expect(await store().has(key)).toBe(true);
    }
  });

  it("only accepts PUT", async () => {
    const res = await call(`http://localhost/api/admin/img/${archetypeKey}`, { method: "GET" });
    expect(res.status).toBe(405);
  });
});
