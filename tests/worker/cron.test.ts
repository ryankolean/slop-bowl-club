// The daily cron deletes rate-limit rows older than 48 hours (spec, D1 schema and Retention).
import {
  createExecutionContext,
  createScheduledController,
  waitOnExecutionContext,
} from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import worker from "../../worker/index.ts";
import { baseEnv, migrate, testEnv } from "./helpers.ts";

const NOW = Date.UTC(2026, 11, 2, 4, 17);
const HOUR = Math.floor(NOW / 3_600_000);

async function hours(): Promise<number[]> {
  const { results } = await baseEnv.DB.prepare("SELECT hour FROM limits ORDER BY hour").all<{
    hour: number;
  }>();
  return results.map((r) => r.hour);
}

beforeEach(migrate);

describe("scheduled limits cleanup", () => {
  it("deletes rows older than 48 h and keeps the last 48 h", async () => {
    const insert = baseEnv.DB.prepare("INSERT INTO limits (key, hour, count) VALUES (?1, ?2, 1)");
    await baseEnv.DB.batch([
      insert.bind("a:img", HOUR - 500),
      insert.bind("a:img", HOUR - 49),
      insert.bind("b:events", HOUR - 48),
      insert.bind("a:img", HOUR - 1),
      insert.bind("a:img", HOUR),
    ]);
    const ctx = createExecutionContext();
    await worker.scheduled(
      createScheduledController({ scheduledTime: NOW, cron: "17 4 * * *" }),
      testEnv(),
      ctx,
    );
    await waitOnExecutionContext(ctx);
    expect(await hours()).toEqual([HOUR - 48, HOUR - 1, HOUR]);
  });

  it("runs cleanly on an empty table", async () => {
    const ctx = createExecutionContext();
    await worker.scheduled(createScheduledController({ scheduledTime: NOW }), testEnv(), ctx);
    await waitOnExecutionContext(ctx);
    expect(await hours()).toEqual([]);
  });
});
