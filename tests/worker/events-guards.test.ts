// POST /api/events against the T33 helpers' verdicts: the hourly limit and a quota "drop".
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiError } from "../../src/contracts/api.ts";
import { baseEnv, call, migrate } from "./helpers.ts";

type Verdicts = { limit: boolean; quota: "ok" | "drop"; ips: string[] };
const verdicts = vi.hoisted((): Verdicts => ({ limit: true, quota: "ok", ips: [] }));

vi.mock("../../worker/limits.ts", () => ({
  checkLimit: (_env: unknown, ip: string, action: string) => {
    verdicts.ips.push(`${ip}:${action}`);
    return Promise.resolve(verdicts.limit);
  },
}));
vi.mock("../../worker/quota.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../worker/quota.ts")>()),
  chargeQuota: () => Promise.resolve(verdicts.quota),
}));

const post = (): Request =>
  new Request("http://localhost/api/events", {
    method: "POST",
    headers: { "cf-connecting-ip": "198.51.100.4" },
    body: JSON.stringify({ names: ["video_saved"] }),
  });

const written = async (): Promise<number> =>
  (await baseEnv.DB.prepare("SELECT COUNT(*) AS n FROM events").first<{ n: number }>())?.n ?? 0;

beforeEach(async () => {
  await migrate();
  await baseEnv.DB.prepare("DELETE FROM events").run();
  verdicts.limit = true;
  verdicts.quota = "ok";
  verdicts.ips.length = 0;
});

describe("POST /api/events guards", () => {
  it("checks the hourly events limit for the caller's IP", async () => {
    expect((await call(post())).status).toBe(204);
    expect(verdicts.ips).toEqual(["198.51.100.4:events"]);
  });

  it("answers 429 rate_limited when the hourly limit is spent, and writes nothing", async () => {
    verdicts.limit = false;
    const res = await call(post());
    expect(res.status).toBe(429);
    expect((await res.json<ApiError>()).error.code).toBe("rate_limited");
    expect(await written()).toBe(0);
  });

  it("drops the batch silently when the quota says drop", async () => {
    verdicts.quota = "drop";
    expect((await call(post())).status).toBe(204);
    expect(await written()).toBe(0);
  });
});
