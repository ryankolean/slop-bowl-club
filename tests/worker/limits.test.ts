// D1 hourly and daily write limits (spec, Security and abuse, Rate limits).
import { beforeEach, describe, expect, it } from "vitest";
import { checkLimit, ipBucket } from "../../worker/limits.ts";
import { baseEnv, migrate, testEnv } from "./helpers.ts";

const NOW = Date.UTC(2026, 11, 2, 12, 30);
const HOUR = 3_600_000;

async function hits(n: number, ip: string, action: Parameters<typeof checkLimit>[2], now = NOW) {
  const out: boolean[] = [];
  for (let i = 0; i < n; i++) out.push(await checkLimit(testEnv(), ip, action, now));
  return out;
}

beforeEach(migrate);

describe("checkLimit", () => {
  it("allows 30 image uploads an hour per client, then refuses", async () => {
    const r = await hits(31, "203.0.113.1", "img");
    expect(r.slice(0, 30).every(Boolean)).toBe(true);
    expect(r[30]).toBe(false);
    // A different client is unaffected.
    expect(await checkLimit(testEnv(), "203.0.113.2", "img", NOW)).toBe(true);
  });

  it("allows 100 image uploads a day across hours, then refuses", async () => {
    for (let h = 0; h < 4; h++) {
      const r = await hits(25, "203.0.113.1", "img", NOW + h * HOUR);
      expect(r.every(Boolean)).toBe(true);
    }
    expect(await checkLimit(testEnv(), "203.0.113.1", "img", NOW + 4 * HOUR)).toBe(false);
    // 24 hours after the first hour, its uploads no longer count.
    expect(await checkLimit(testEnv(), "203.0.113.1", "img", NOW + 24 * HOUR)).toBe(true);
  });

  it("does not count refused attempts", async () => {
    await hits(40, "203.0.113.1", "img");
    const row = await baseEnv.DB.prepare("SELECT SUM(count) AS n FROM limits").first<{
      n: number;
    }>();
    expect(row?.n).toBe(30);
  });

  it("applies each action's hourly limit separately", async () => {
    for (const [action, max] of [
      ["events", 10],
      ["publish", 10],
      ["rating", 60],
    ] as const) {
      const r = await hits(max + 1, "203.0.113.1", action);
      expect(r.filter(Boolean)).toHaveLength(max);
    }
  });

  it("stores an HMAC of the address, never the address itself", async () => {
    await checkLimit(testEnv(), "203.0.113.77", "img", NOW);
    const row = await baseEnv.DB.prepare("SELECT key FROM limits").first<{ key: string }>();
    expect(row?.key).toMatch(/^[A-Za-z0-9_-]{22}:img$/);
    expect(row?.key).not.toContain("203.0.113.77");
  });

  it("puts every address of an IPv6 /64 in one bucket", async () => {
    expect(ipBucket("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64");
    expect(ipBucket("2001:DB8:1:2:ffff:ffff:ffff:ffff")).toBe("2001:db8:1:2::/64");
    expect(ipBucket("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(ipBucket("::ffff:192.0.2.1")).toBe("0:0:0:0::/64");
    expect(ipBucket("192.0.2.1")).toBe("192.0.2.1");
    await hits(30, "2001:db8:1:2::1", "img");
    expect(await checkLimit(testEnv(), "2001:db8:1:2::9999", "img", NOW)).toBe(false);
  });

  it("fails closed without an HMAC key", async () => {
    expect(await checkLimit(testEnv({ HMAC_KEY: "" }), "203.0.113.1", "img", NOW)).toBe(false);
  });
});
