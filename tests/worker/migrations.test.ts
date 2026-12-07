// Contract C11 migrations: both migration sets apply to local D1, in the production layout (one
// database per binding) and the preview layout (both sets in one database), and match the spec's
// D1 schema sketch.
import { env } from "cloudflare:workers";
import { applyD1Migrations, type D1Migration } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import type { Env } from "../../worker/env.ts";

// Vite inlines the SQL files at transform time; the Worker runtime has no file system.
declare global {
  interface ImportMeta {
    glob(
      pattern: string,
      options: { query: "?raw"; import: "default"; eager: true },
    ): Record<string, string>;
  }
}

const m1Files = import.meta.glob("../../migrations/*.sql", {
  query: "?raw",
  import: "default",
  eager: true,
});
const imageFiles = import.meta.glob("../../migrations-images/*.sql", {
  query: "?raw",
  import: "default",
  eager: true,
});

// Same split wrangler applies: drop line comments, one statement per semicolon.
function toMigrations(files: Record<string, string>): D1Migration[] {
  return Object.entries(files)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, sql]) => ({
      name: path.split("/").pop() ?? path,
      queries: sql
        .split("\n")
        .map((l) => l.replace(/--.*$/, ""))
        .join("\n")
        .split(";")
        .map((q) => q.trim())
        .filter((q) => q.length > 0),
    }));
}

const M1 = toMigrations(m1Files);
const IMAGES = toMigrations(imageFiles);
const { DB, IMAGES_DB } = env as unknown as Env;

type Column = {
  name: string;
  type: string;
  notnull: number;
  dflt_value: string | null;
  pk: number;
};

async function columns(db: D1Database, table: string): Promise<Column[]> {
  const { results } = await db.prepare(`PRAGMA table_info(${table})`).all<Column>();
  return results;
}

async function tables(db: D1Database): Promise<string[]> {
  const { results } = await db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name",
    )
    .all<{ name: string }>();
  return results.map((r) => r.name);
}

const shape = (cols: Column[]): string[] =>
  cols.map((c) => `${c.name} ${c.type}${c.notnull ? " NOT NULL" : ""}${c.pk ? ` PK${c.pk}` : ""}`);

describe("C11 migration files", () => {
  it("ship 0001_m1.sql and 0001_images.sql with distinct names", () => {
    expect(M1.map((m) => m.name)).toEqual(["0001_m1.sql", "0002_m2.sql"]);
    expect(IMAGES.map((m) => m.name)).toEqual(["0001_images.sql"]);
  });

  it("are additive only", () => {
    for (const m of [...M1, ...IMAGES]) {
      for (const q of m.queries) {
        expect(q, m.name).not.toMatch(/\b(DROP|RENAME|DELETE|UPDATE)\b/i);
        expect(q, m.name).toMatch(/^CREATE (TABLE|INDEX|UNIQUE INDEX) /i);
      }
    }
  });
});

describe("C11 migrations on local D1, production layout", () => {
  it("creates the M1 tables in DB as the spec sketches them", async () => {
    await applyD1Migrations(DB, M1);
    expect(await tables(DB)).toEqual(expect.arrayContaining(["events", "limits", "quota"]));
    expect(shape(await columns(DB, "events"))).toEqual([
      "day TEXT NOT NULL PK1",
      "name TEXT NOT NULL PK2",
      "count INTEGER NOT NULL",
    ]);
    expect(shape(await columns(DB, "limits"))).toEqual([
      "key TEXT NOT NULL PK1",
      "hour INTEGER NOT NULL PK2",
      "count INTEGER NOT NULL",
    ]);
    expect(shape(await columns(DB, "quota"))).toEqual([
      "day TEXT PK1",
      "rows_written INTEGER NOT NULL",
      "images_count INTEGER NOT NULL",
      "images_bytes INTEGER NOT NULL",
    ]);
  });

  it("creates the images table in IMAGES_DB with a jpg blob column", async () => {
    await applyD1Migrations(IMAGES_DB as D1Database, IMAGES);
    expect(shape(await columns(IMAGES_DB as D1Database, "images"))).toEqual([
      "key TEXT PK1",
      "jpg BLOB NOT NULL",
      "bytes INTEGER NOT NULL",
      "created_at INTEGER NOT NULL",
    ]);
  });

  it("counts events with an upsert and defaults counters to zero", async () => {
    await applyD1Migrations(DB, M1);
    const bump = DB.prepare(
      "INSERT INTO events (day, name, count) VALUES (?1, ?2, 1) ON CONFLICT (day, name) DO UPDATE SET count = count + 1",
    ).bind("2026-12-02", "share_link");
    await DB.batch([bump, bump, DB.prepare("INSERT INTO quota (day) VALUES ('2026-12-02')")]);
    const ev = await DB.prepare("SELECT count FROM events WHERE day = '2026-12-02'").first<{
      count: number;
    }>();
    expect(ev?.count).toBe(2);
    const q = await DB.prepare("SELECT * FROM quota WHERE day = '2026-12-02'").first();
    expect(q).toEqual({ day: "2026-12-02", rows_written: 0, images_count: 0, images_bytes: 0 });
  });

  it("stores and reads back JPEG bytes, and rejects a duplicate key", async () => {
    const db = IMAGES_DB as D1Database;
    await applyD1Migrations(db, IMAGES);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    const put = db
      .prepare("INSERT INTO images (key, jpg, bytes, created_at) VALUES (?1, ?2, ?3, ?4)")
      .bind("v0a1b2c3d/abc.jpg", jpg.buffer, jpg.byteLength, 1_764_633_600);
    await put.run();
    await expect(put.run()).rejects.toThrow();
    const row = await db
      .prepare("SELECT jpg, bytes FROM images WHERE key = ?1")
      .bind("v0a1b2c3d/abc.jpg")
      .first<{ jpg: number[] | ArrayBuffer; bytes: number }>();
    expect(row?.bytes).toBe(7);
    expect([
      ...new Uint8Array(row?.jpg instanceof ArrayBuffer ? row.jpg : (row?.jpg ?? [])),
    ]).toEqual([...jpg]);
  });

  it("applies again as a no-op", async () => {
    await applyD1Migrations(DB, M1);
    await applyD1Migrations(DB, M1);
    const { results } = await DB.prepare("SELECT name FROM d1_migrations").all<{ name: string }>();
    expect(results.map((r) => r.name)).toEqual(["0001_m1.sql", "0002_m2.sql"]);
  });
});

describe("C11 migrations on local D1, preview layout", () => {
  it("applies both sets to one database without a clash", async () => {
    // Preview binds DB and IMAGES_DB to the same database (wrangler.jsonc env.preview).
    const shared = IMAGES_DB as D1Database;
    await applyD1Migrations(shared, IMAGES);
    await applyD1Migrations(shared, M1);
    await applyD1Migrations(shared, IMAGES);
    expect(await tables(shared)).toEqual(
      expect.arrayContaining(["events", "images", "limits", "quota"]),
    );
    const { results } = await shared
      .prepare("SELECT name FROM d1_migrations ORDER BY name")
      .all<{ name: string }>();
    expect(results.map((r) => r.name)).toEqual(["0001_images.sql", "0001_m1.sql", "0002_m2.sql"]);
  });
});
