// T48: the M2 migration creates every table and index of the spec's D1 schema sketch, additive only,
// in both the production layout (DB) and the preview layout (one database for both sets).
import { env } from "cloudflare:workers";
import { applyD1Migrations, type D1Migration } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import type { Env } from "../../worker/env.ts";

declare global {
  interface ImportMeta {
    glob(
      pattern: string,
      options: { query: "?raw"; import: "default"; eager: true },
    ): Record<string, string>;
  }
}

const files = import.meta.glob("../../migrations/*.sql", {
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
function toMigrations(set: Record<string, string>): D1Migration[] {
  return Object.entries(set)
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

const ALL = toMigrations(files);
const M2 = ALL.find((m) => m.name === "0002_m2.sql");
const { DB, IMAGES_DB } = env as unknown as Env;

type Column = {
  name: string;
  type: string;
  notnull: number;
  dflt_value: string | null;
  pk: number;
};

async function shape(db: D1Database, table: string): Promise<string[]> {
  const { results } = await db.prepare(`PRAGMA table_info(${table})`).all<Column>();
  return results.map(
    (c) =>
      `${c.name} ${c.type}${c.notnull ? " NOT NULL" : ""}${c.dflt_value !== null ? ` DEFAULT ${c.dflt_value}` : ""}${c.pk ? ` PK${c.pk}` : ""}`,
  );
}

async function indexSql(db: D1Database): Promise<Record<string, string>> {
  const { results } = await db
    .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL")
    .all<{ name: string; sql: string }>();
  return Object.fromEntries(results.map((r) => [r.name, r.sql.replace(/\s+/g, " ")]));
}

describe("T48 migration file", () => {
  it("ships 0002_m2.sql after the M1 migration", () => {
    expect(ALL.map((m) => m.name)).toEqual(["0001_m1.sql", "0002_m2.sql"]);
  });

  it("is additive only", () => {
    expect(M2?.queries.length).toBeGreaterThan(0);
    for (const q of M2?.queries ?? []) {
      expect(q).not.toMatch(/\b(DROP|RENAME|DELETE|UPDATE|ALTER)\b/i);
      expect(q).toMatch(/^CREATE (TABLE|INDEX|UNIQUE INDEX) /i);
    }
  });
});

describe("T48 migration on local D1", () => {
  it("creates bowls, ratings and rating_daily as the spec sketches them", async () => {
    await applyD1Migrations(DB, ALL);
    expect(await shape(DB, "bowls")).toEqual([
      "id TEXT PK1",
      "code TEXT NOT NULL",
      "name TEXT NOT NULL",
      "protein_family TEXT NOT NULL",
      "diet TEXT NOT NULL",
      "allergens INTEGER NOT NULL",
      "kcal INTEGER NOT NULL",
      "protein_g INTEGER NOT NULL",
      "carbs_g INTEGER NOT NULL",
      "fat_g INTEGER NOT NULL",
      "rating_sum INTEGER NOT NULL DEFAULT 0",
      "rating_count INTEGER NOT NULL DEFAULT 0",
      "score REAL NOT NULL DEFAULT 3.5",
      "created_at INTEGER NOT NULL",
    ]);
    expect(await shape(DB, "ratings")).toEqual([
      "bowl_id TEXT NOT NULL PK1",
      "voter_hash TEXT NOT NULL PK2",
      "stars INTEGER NOT NULL",
      "created_at INTEGER NOT NULL",
      "updated_at INTEGER NOT NULL",
    ]);
    expect(await shape(DB, "rating_daily")).toEqual([
      "bowl_id TEXT NOT NULL PK1",
      "day TEXT NOT NULL PK2",
      "sum INTEGER NOT NULL DEFAULT 0",
      "count INTEGER NOT NULL DEFAULT 0",
    ]);
  });

  it("creates every sketched index", async () => {
    await applyD1Migrations(DB, ALL);
    const idx = await indexSql(DB);
    expect(idx["bowls_score"]).toMatch(/ON bowls ?\(score DESC, id\)/);
    expect(idx["bowls_new"]).toMatch(/ON bowls ?\(created_at DESC, id\)/);
    expect(idx["bowls_protein"]).toMatch(/ON bowls ?\(protein_g DESC, id\)/);
    expect(idx["bowls_family_score"]).toMatch(/ON bowls ?\(protein_family, score DESC, id\)/);
    expect(idx["rating_daily_day"]).toMatch(/ON rating_daily ?\(day\)/);
  });

  it("keeps one bowl per code, ratings tied to a bowl and stars within 1 to 5", async () => {
    await applyD1Migrations(DB, ALL);
    const bowl = (id: string, code: string) =>
      DB.prepare(
        "INSERT INTO bowls (id, code, name, protein_family, diet, allergens, kcal, protein_g, carbs_g, fat_g, created_at) VALUES (?1, ?2, 'n', 'poultry', 'omni', 0, 600, 40, 60, 20, 1)",
      ).bind(id, code);
    await bowl("m2-a", "m2-code").run();
    await expect(bowl("m2-b", "m2-code").run()).rejects.toThrow();
    const row = await DB.prepare("SELECT score, rating_sum, rating_count FROM bowls WHERE id = ?1")
      .bind("m2-a")
      .first();
    expect(row).toEqual({ score: 3.5, rating_sum: 0, rating_count: 0 });
    const rate = (bowlId: string, stars: number) =>
      DB.prepare(
        "INSERT INTO ratings (bowl_id, voter_hash, stars, created_at, updated_at) VALUES (?1, 'v', ?2, 1, 1)",
      ).bind(bowlId, stars);
    await expect(rate("m2-a", 0).run()).rejects.toThrow();
    await expect(rate("m2-a", 6).run()).rejects.toThrow();
    await expect(rate("m2-missing", 3).run()).rejects.toThrow();
    await rate("m2-a", 5).run();
  });

  it("applies in the preview layout next to the image migrations", async () => {
    const shared = IMAGES_DB as D1Database;
    await applyD1Migrations(shared, toMigrations(imageFiles));
    await applyD1Migrations(shared, ALL);
    await applyD1Migrations(shared, ALL);
    const { results } = await shared
      .prepare("SELECT name FROM d1_migrations ORDER BY name")
      .all<{ name: string }>();
    expect(results.map((r) => r.name)).toEqual(
      expect.arrayContaining(["0001_images.sql", "0001_m1.sql", "0002_m2.sql"]),
    );
    expect(await shape(shared, "bowls")).toContain("score REAL NOT NULL DEFAULT 3.5");
  });
});
