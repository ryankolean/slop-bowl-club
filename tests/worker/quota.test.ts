// Global free-tier caps in the quota table (spec, Security and abuse, Global caps).
import { beforeEach, describe, expect, it } from "vitest";
import { CAPS } from "../../src/contracts/constants.ts";
import { chargeQuota, IMAGE_ROWS_STOP, quotaLevel, refundQuota } from "../../worker/quota.ts";
import { baseEnv, migrate, testEnv } from "./helpers.ts";

const NOW = Date.UTC(2026, 11, 2, 12);
const DAY = "2026-12-02";

type Row = { day: string; rows_written: number; images_count: number; images_bytes: number };

async function seed(day: string, rows: number, count: number, bytes: number): Promise<void> {
  await baseEnv.DB.prepare("INSERT INTO quota VALUES (?1, ?2, ?3, ?4)")
    .bind(day, rows, count, bytes)
    .run();
}
const row = (day = DAY) =>
  baseEnv.DB.prepare("SELECT * FROM quota WHERE day = ?1").bind(day).first<Row>();

beforeEach(migrate);

describe("chargeQuota", () => {
  it("adds rows and image totals to today's row", async () => {
    expect(await chargeQuota(testEnv(), 3, { bytes: 1000 }, NOW)).toBe("ok");
    expect(await chargeQuota(testEnv(), 2, undefined, NOW)).toBe("ok");
    expect(await row()).toMatchObject({ rows_written: 5, images_count: 1, images_bytes: 1000 });
  });

  it("copies the image running totals forward to a new day, but not the rows", async () => {
    await seed("2026-12-01", 500, 40, 9000);
    expect(await chargeQuota(testEnv(), 3, { bytes: 100 }, NOW)).toBe("ok");
    expect(await row()).toMatchObject({ rows_written: 3, images_count: 41, images_bytes: 9100 });
  });

  it("stops images at 30,000 objects, on a new day too", async () => {
    await seed("2026-12-01", 0, CAPS.imageObjects, 0);
    expect(await chargeQuota(testEnv(), 3, { bytes: 1 }, NOW)).toBe("drop");
    expect(await row()).toBeNull();
    await seed(DAY, 0, CAPS.imageObjects - 1, 0);
    expect(await chargeQuota(testEnv(), 3, { bytes: 1 }, NOW)).toBe("ok");
    expect(await chargeQuota(testEnv(), 3, { bytes: 1 }, NOW)).toBe("drop");
    expect((await row())?.images_count).toBe(CAPS.imageObjects);
  });

  it("stops images at the byte cap of the bound store", async () => {
    await seed(DAY, 0, 0, CAPS.imageBytes.d1 - 100);
    expect(await chargeQuota(testEnv(), 3, { bytes: 101 }, NOW)).toBe("drop");
    expect(await chargeQuota(testEnv(), 3, { bytes: 100 }, NOW)).toBe("ok");
  });

  it("drops events at 60k rows today while images go on until 80k", async () => {
    await seed(DAY, CAPS.d1RowsWrittenSoft, 0, 0);
    expect(await chargeQuota(testEnv(), 1, undefined, NOW)).toBe("drop");
    expect(await chargeQuota(testEnv(), 3, { bytes: 1 }, NOW)).toBe("ok");
    await baseEnv.DB.prepare("UPDATE quota SET rows_written = ?1").bind(IMAGE_ROWS_STOP).run();
    expect(await chargeQuota(testEnv(), 3, { bytes: 1 }, NOW)).toBe("drop");
    expect(IMAGE_ROWS_STOP).toBe(80_000);
  });

  it("refunds a charge on the same day's row, never below zero", async () => {
    await seed(DAY, 10, 5, 5000);
    await refundQuota(testEnv(), 3, { bytes: 1000 }, NOW);
    expect(await row()).toMatchObject({ rows_written: 7, images_count: 4, images_bytes: 4000 });
    await refundQuota(testEnv(), 100, { bytes: 100_000 }, NOW);
    expect(await row()).toMatchObject({ rows_written: 0, images_count: 3, images_bytes: 0 });
  });

  it("reports full to health once a cap is reached", async () => {
    await seed(DAY, 0, CAPS.imageObjects, 0);
    expect(await quotaLevel(testEnv(), NOW)).toBe("full");
  });
});
