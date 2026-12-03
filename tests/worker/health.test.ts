import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { ApiError, Health } from "../../src/contracts/api.ts";
import { ART_VERSION } from "../../src/art/version.ts";
import { baseEnv, call, migrate, testEnv } from "./helpers.ts";

// Types `exports.default` as the Worker entry.
declare global {
  namespace Cloudflare {
    interface GlobalProps {
      mainModule: typeof import("../../worker/index");
    }
  }
}

const HEALTH = "http://localhost/api/health";
const REAL_SECRET = "0x4AAAAAAAnotATestSecretAtAll000000";
const today = (): string => new Date().toISOString().slice(0, 10);

async function seedQuota(day: string, rows: number, count: number, bytes: number): Promise<void> {
  await baseEnv.DB.prepare(
    "INSERT INTO quota (day, rows_written, images_count, images_bytes) VALUES (?1, ?2, ?3, ?4)",
  )
    .bind(day, rows, count, bytes)
    .run();
}

const broken = {
  prepare() {
    throw new Error("D1 down");
  },
} as unknown as D1Database;

// Reachable, but without the M1 schema: what `wrangler dev` sees before `npm run db:migrate:local`.
const unmigrated = {
  prepare(sql: string) {
    return /\bquota\b/.test(sql)
      ? { first: () => Promise.reject(new Error("D1_ERROR: no such table: quota")) }
      : baseEnv.DB.prepare(sql);
  },
} as unknown as D1Database;

beforeEach(migrate);

describe("GET /api/health without migrations", () => {
  it("stays ok locally, so wrangler dev starts on a fresh database", async () => {
    const res = await call(HEALTH, undefined, testEnv({ DB: unmigrated }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, storage: "ok", quota: "ok" });
  });

  for (const environment of ["preview", "production"] as const) {
    it(`fails with 503 in ${environment}, where deploys apply migrations first`, async () => {
      const res = await call(
        HEALTH,
        undefined,
        testEnv({ ENVIRONMENT: environment, DB: unmigrated }),
      );
      expect(res.status).toBe(503);
      expect(await res.json()).toMatchObject({ ok: false, storage: "error" });
    });
  }
});

describe("GET /api/health", () => {
  it("returns the C11 health shape as uncached JSON from the deployed entry", async () => {
    const res = await exports.default.fetch(HEALTH);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json<Health>();
    expect(Object.keys(body).sort()).toEqual(
      ["artVersion", "env", "ok", "quota", "storage", "turnstile"].sort(),
    );
    expect(body.env).toBe("local");
    expect(body.artVersion).toBe(ART_VERSION);
  });

  it("is ok with test Turnstile keys outside production", async () => {
    const res = await call(HEALTH);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      storage: "ok",
      turnstile: "test",
      quota: "ok",
      artVersion: ART_VERSION,
      env: "local",
    } satisfies Health);
  });

  it("reports test mode in preview even with a real secret (PR previews use test keys, D7)", async () => {
    const res = await call(
      HEALTH,
      undefined,
      testEnv({ ENVIRONMENT: "preview", TURNSTILE_SECRET: REAL_SECRET }),
    );
    expect(res.status).toBe(200);
    const body = await res.json<Health>();
    expect(body).toMatchObject({ ok: true, turnstile: "test", env: "preview" });
  });

  it("reports production mode in production with a real secret", async () => {
    const res = await call(
      HEALTH,
      undefined,
      testEnv({ ENVIRONMENT: "production", TURNSTILE_SECRET: REAL_SECRET }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      ok: true,
      turnstile: "production",
      env: "production",
    });
  });

  for (const secret of [
    "1x0000000000000000000000000000000AA",
    "2x0000000000000000000000000000000AA",
    "3x0000000000000000000000000000000AA",
    "",
  ]) {
    it(`fails with 503 when production runs the test secret ${JSON.stringify(secret)}`, async () => {
      const res = await call(
        HEALTH,
        undefined,
        testEnv({ ENVIRONMENT: "production", TURNSTILE_SECRET: secret }),
      );
      expect(res.status).toBe(503);
      expect(await res.json()).toMatchObject({ ok: false, turnstile: "test", storage: "ok" });
    });
  }

  it("fails with 503 and storage error when D1 cannot be read", async () => {
    const res = await call(HEALTH, undefined, testEnv({ DB: broken }));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ ok: false, storage: "error" });
  });

  it("fails with 503 and storage error when the image store cannot be read", async () => {
    const res = await call(HEALTH, undefined, testEnv({ IMAGES_DB: broken }));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ ok: false, storage: "error" });
  });

  it("reports quota near above 80% of a cap and full at the cap, still ok", async () => {
    await seedQuota(today(), 48_001, 10, 1000);
    expect(await (await call(HEALTH)).json()).toMatchObject({ ok: true, quota: "near" });
    await baseEnv.DB.prepare("UPDATE quota SET images_count = 30000").run();
    const res = await call(HEALTH);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, quota: "full" });
  });

  it("counts image bytes against the D1 cap while IMAGES_DB is bound", async () => {
    await seedQuota(today(), 0, 1, 450_000_000);
    expect(await (await call(HEALTH)).json()).toMatchObject({ quota: "full" });
  });

  it("carries image totals forward but counts row writes for today only", async () => {
    await seedQuota("2000-01-01", 60_000, 29_000, 0);
    expect(await (await call(HEALTH)).json()).toMatchObject({ quota: "near" });
  });

  it("answers another method with a 405 ApiError", async () => {
    const res = await call(HEALTH, { method: "POST" });
    expect(res.status).toBe(405);
    const body = await res.json<ApiError>();
    expect(body.error.code).toBe("bad_request");
  });

  it("answers an unknown api route with a JSON 404", async () => {
    const res = await exports.default.fetch("http://localhost/api/nope");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: { code: "not_found", message: "Unknown endpoint." },
    } satisfies ApiError);
  });
});
