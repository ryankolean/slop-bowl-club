// C11 ImageStore on the D1 blob database (decision D2).
import { beforeEach, describe, expect, it } from "vitest";
import { createD1Store } from "../../worker/store/d1.ts";
import { baseEnv, migrate } from "./helpers.ts";

const bytes = (...b: number[]): ArrayBuffer => new Uint8Array(b).buffer;
const store = () => createD1Store(baseEnv.IMAGES_DB as D1Database);

beforeEach(migrate);

describe("D1 image store", () => {
  it("reports an absent key as missing", async () => {
    expect(await store().has("v1/a.jpg")).toBe(false);
    expect(await store().get("v1/a.jpg")).toBeNull();
  });

  it("stores bytes once and reads them back exactly", async () => {
    expect(await store().putIfAbsent("v1/a.jpg", bytes(0xff, 0xd8, 7, 0))).toBe("stored");
    expect(await store().has("v1/a.jpg")).toBe(true);
    const got = await store().get("v1/a.jpg");
    expect(got).toBeInstanceOf(ArrayBuffer);
    expect([...new Uint8Array(got ?? new ArrayBuffer(0))]).toEqual([0xff, 0xd8, 7, 0]);
  });

  it("keeps the first write when the key already exists", async () => {
    await store().putIfAbsent("v1/a.jpg", bytes(1));
    expect(await store().putIfAbsent("v1/a.jpg", bytes(2, 2))).toBe("exists");
    expect([...new Uint8Array((await store().get("v1/a.jpg")) ?? new ArrayBuffer(0))]).toEqual([1]);
  });

  it("deletes a key, and deleting a missing key is fine", async () => {
    await store().putIfAbsent("v1/a.jpg", bytes(1));
    await store().delete("v1/a.jpg");
    await store().delete("v1/missing.jpg");
    expect(await store().has("v1/a.jpg")).toBe(false);
  });

  it("sums the object count and bytes", async () => {
    expect(await store().usage()).toEqual({ count: 0, bytes: 0 });
    await store().putIfAbsent("v1/a.jpg", bytes(1, 2, 3));
    await store().putIfAbsent("v1/b.jpg", bytes(4, 5));
    expect(await store().usage()).toEqual({ count: 2, bytes: 5 });
  });
});
