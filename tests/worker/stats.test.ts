// Admin GET /api/stats (C11): today's event counts and quota usage, no-store, fails closed.
import { beforeEach, describe, expect, it } from "vitest";
import type { ApiError, Stats } from "../../src/contracts/api.ts";
import { CAPS, EVENT_NAMES } from "../../src/contracts/constants.ts";
import { ADMIN, baseEnv, call, migrate, testEnv } from "./helpers.ts";

const today = (): string => new Date().toISOString().slice(0, 10);

function get(key: string | null = ADMIN): Request {
  const headers = new Headers();
  if (key !== null) headers.set("x-admin-key", key);
  return new Request("http://localhost/api/stats", { headers });
}

beforeEach(async () => {
  await migrate();
  await baseEnv.DB.prepare("DELETE FROM events").run();
});

describe("GET /api/stats", () => {
  it("fails closed with 503 when the admin secret is unset", async () => {
    const res = await call(get(), undefined, testEnv({ ADMIN_KEY: "" }));
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("answers 401 unauthorized without the key or with a wrong one", async () => {
    for (const key of [null, "", "wrong", `${ADMIN}x`]) {
      const res = await call(get(key));
      expect(res.status, String(key)).toBe(401);
      expect((await res.json<ApiError>()).error.code).toBe("unauthorized");
    }
  });

  it("reports today's counts for every client event, quota usage and caps", async () => {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    await baseEnv.DB.batch([
      baseEnv.DB.prepare("INSERT INTO events (day, name, count) VALUES (?, 'share_link', 3)").bind(
        today(),
      ),
      baseEnv.DB.prepare("INSERT INTO events (day, name, count) VALUES (?, 'share_link', 9)").bind(
        yesterday,
      ),
      baseEnv.DB.prepare(
        "INSERT INTO quota (day, rows_written, images_count, images_bytes) VALUES (?, 120, 7, 7000)",
      ).bind(today()),
    ]);
    const res = await call(get());
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json<Stats>();
    expect(body.day).toBe(today());
    expect(Object.keys(body.events).sort()).toEqual([...EVENT_NAMES.client].sort());
    expect(body.events.share_link).toBe(3);
    expect(body.events.build_completed).toBe(0);
    expect(body.rowsWritten).toBe(120);
    expect(body.images).toEqual({ count: 7, bytes: 7000 });
    expect(body.caps).toEqual(CAPS);
  });

  it("reports zero rows written today when only an older quota row exists", async () => {
    await baseEnv.DB.prepare(
      "INSERT INTO quota (day, rows_written, images_count, images_bytes) VALUES ('2026-01-01', 500, 4, 400)",
    ).run();
    const body = await (await call(get())).json<Stats>();
    expect(body.rowsWritten).toBe(0);
    expect(body.images).toEqual({ count: 4, bytes: 400 });
  });
});
