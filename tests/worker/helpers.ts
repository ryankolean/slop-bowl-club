// Shared setup for the T31 worker tests: typed env, migrations and a direct call into the Worker.
import { env as rawEnv } from "cloudflare:workers";
import {
  applyD1Migrations,
  createExecutionContext,
  waitOnExecutionContext,
  type D1Migration,
} from "cloudflare:test";
import worker from "../../worker/index.ts";
import type { Env } from "../../worker/env.ts";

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

export const baseEnv = rawEnv as unknown as Env;

export const TEST_SECRET = "1x0000000000000000000000000000000AA";
export const ADMIN = "test-admin-key";

// Local bindings with fixed secrets, so tests never depend on a developer's .dev.vars.
export function testEnv(overrides: Partial<Env> = {}): Env {
  return {
    ...baseEnv,
    TURNSTILE_SECRET: TEST_SECRET,
    ADMIN_KEY: ADMIN,
    HMAC_KEY: "test-hmac",
    ...overrides,
  };
}

export async function migrate(): Promise<void> {
  await applyD1Migrations(baseEnv.DB, toMigrations(m1Files));
  await applyD1Migrations(baseEnv.IMAGES_DB as D1Database, toMigrations(imageFiles));
  await baseEnv.DB.batch([
    baseEnv.DB.prepare("DELETE FROM quota"),
    baseEnv.DB.prepare("DELETE FROM limits"),
  ]);
  await (baseEnv.IMAGES_DB as D1Database).prepare("DELETE FROM images").run();
}

export async function call(
  input: string | Request,
  init?: RequestInit,
  env: Env = testEnv(),
): Promise<Response> {
  const request = (typeof input === "string" ? new Request(input, init) : input) as Parameters<
    typeof worker.fetch
  >[0];
  const ctx = createExecutionContext();
  const res = await worker.fetch(request, env, ctx);
  await waitOnExecutionContext(ctx);
  return res;
}
