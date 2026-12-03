// POST /api/events (C11): allowlisted batches of 1 to 20 names, counted by day and name only.
import { beforeEach, describe, expect, it } from "vitest";
import type { ApiError } from "../../src/contracts/api.ts";
import { CAPS, EVENT_NAMES } from "../../src/contracts/constants.ts";
import { baseEnv, call, migrate } from "./helpers.ts";

const today = (): string => new Date().toISOString().slice(0, 10);

function post(body: unknown, raw = false): Request {
  return new Request("http://localhost/api/events", {
    method: "POST",
    headers: { "content-type": "application/json", "cf-connecting-ip": "203.0.113.7" },
    body: raw ? String(body) : JSON.stringify(body),
  });
}

async function counts(): Promise<Record<string, number>> {
  const { results } = await baseEnv.DB.prepare("SELECT name, count FROM events WHERE day = ?")
    .bind(today())
    .all<{ name: string; count: number }>();
  return Object.fromEntries(results.map((r) => [r.name, r.count]));
}

beforeEach(async () => {
  await migrate();
  await baseEnv.DB.prepare("DELETE FROM events").run();
});

describe("POST /api/events", () => {
  it("answers 204 and adds each name to today's count", async () => {
    const first = await call(post({ names: ["build_completed", "share_link"] }));
    expect(first.status).toBe(204);
    expect(await call(post({ names: ["build_completed"] }))).toHaveProperty("status", 204);
    expect(await counts()).toEqual({ build_completed: 2, share_link: 1 });
  });

  it("accepts a full batch of 20 names", async () => {
    const names = Array.from({ length: 20 }, (_, i) => EVENT_NAMES.client[i % 5]);
    expect((await call(post({ names }))).status).toBe(204);
    expect(Object.values(await counts()).reduce((a, b) => a + b, 0)).toBe(20);
  });

  it("answers 400 bad_request for anything but 1 to 20 allowlisted names", async () => {
    const bad: unknown[] = [
      { names: [] },
      { names: Array.from({ length: 21 }, () => "share_link") },
      { names: ["publish"] },
      { names: ["rating"] },
      { names: ["build_completed", "page_view"] },
      { names: [42] },
      { names: "share_link" },
      {},
      null,
      [],
    ];
    for (const body of bad) {
      const res = await call(post(body));
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect((await res.json<ApiError>()).error.code).toBe("bad_request");
    }
    const notJson = await call(post("{names:", true));
    expect(notJson.status).toBe(400);
    const huge = await call(
      post(JSON.stringify({ names: ["share_link"], pad: "x".repeat(5000) }), true),
    );
    expect(huge.status).toBe(400);
    expect(await counts()).toEqual({});
  });

  it("drops event writes once today's rows written pass the soft cap", async () => {
    await baseEnv.DB.prepare("INSERT INTO quota (day, rows_written) VALUES (?, ?)")
      .bind(today(), CAPS.d1RowsWrittenSoft + 1)
      .run();
    const res = await call(post({ names: ["share_image"] }));
    expect(res.status).toBe(204);
    expect(await counts()).toEqual({});
  });

  it("still counts events below the soft cap", async () => {
    await baseEnv.DB.prepare("INSERT INTO quota (day, rows_written) VALUES (?, ?)")
      .bind(today(), CAPS.d1RowsWrittenSoft - 1000)
      .run();
    expect((await call(post({ names: ["share_image"] }))).status).toBe(204);
    expect(await counts()).toEqual({ share_image: 1 });
  });

  it("ignores yesterday's rows written when checking the cap", async () => {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    await baseEnv.DB.prepare("INSERT INTO quota (day, rows_written) VALUES (?, ?)")
      .bind(yesterday, CAPS.d1RowsWrittenSoft * 2)
      .run();
    expect((await call(post({ names: ["image_saved"] }))).status).toBe(204);
    expect(await counts()).toEqual({ image_saved: 1 });
  });
});
