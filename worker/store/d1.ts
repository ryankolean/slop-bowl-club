// C11 ImageStore on the D1 blob database (decision D2). Switching to R2 changes only worker/store/*.
import type { Env } from "../env.ts";
import type { ImageStore } from "./types.ts";

const toBuffer = (v: ArrayBuffer | number[]): ArrayBuffer =>
  v instanceof ArrayBuffer ? v : new Uint8Array(v).buffer;

export function createD1Store(db: D1Database): ImageStore {
  return {
    async has(key) {
      return (await db.prepare("SELECT 1 FROM images WHERE key = ?1").bind(key).first()) !== null;
    },
    async get(key) {
      const row = await db
        .prepare("SELECT jpg FROM images WHERE key = ?1")
        .bind(key)
        .first<{ jpg: ArrayBuffer | number[] }>();
      return row ? toBuffer(row.jpg) : null;
    },
    async putIfAbsent(key, jpeg) {
      // One atomic statement: first write wins.
      const res = await db
        .prepare(
          "INSERT INTO images (key, jpg, bytes, created_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (key) DO NOTHING",
        )
        .bind(key, jpeg, jpeg.byteLength, Math.floor(Date.now() / 1000))
        .run();
      return res.meta.changes === 1 ? "stored" : "exists";
    },
    async delete(key) {
      await db.prepare("DELETE FROM images WHERE key = ?1").bind(key).run();
    },
    async usage() {
      const row = await db
        .prepare("SELECT COUNT(*) AS count, COALESCE(SUM(bytes), 0) AS bytes FROM images")
        .first<{ count: number; bytes: number }>();
      return { count: row?.count ?? 0, bytes: row?.bytes ?? 0 };
    },
  };
}

// The bound image store. Only IMAGES_DB exists today; an R2 store would be picked here.
export function imageStore(env: Env): ImageStore {
  if (!env.IMAGES_DB) throw new Error("No image store bound");
  return createD1Store(env.IMAGES_DB);
}
