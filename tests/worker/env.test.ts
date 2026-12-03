// Contract C11 Worker env: worker/env.ts names exactly the bindings and vars that wrangler.jsonc
// declares for local, preview and production, plus the three Worker secrets.
import { env } from "cloudflare:workers";
import { describe, expect, expectTypeOf, it } from "vitest";
import type { Health } from "../../src/contracts/api.ts";
import type { Env } from "../../worker/env.ts";

declare global {
  interface ImportMeta {
    glob(
      pattern: string,
      options: { query: "?raw"; import: "default"; eager: true },
    ): Record<string, string>;
  }
}

const wranglerText =
  Object.values(
    import.meta.glob("../../wrangler.jsonc", { query: "?raw", import: "default", eager: true }),
  )[0] ?? "";

const BINDINGS = ["ASSETS", "DB", "IMAGES_DB", "RATE_LIMITER"] as const;
const VARS = ["ENVIRONMENT", "SITE_ORIGIN", "TURNSTILE_HOSTS"] as const;
const SECRETS = ["TURNSTILE_SECRET", "ADMIN_KEY", "HMAC_KEY"] as const;
// The R2 alternative to IMAGES_DB (owner's storage decision); unbound today.
type Optional = "IMAGES";

type Binding = { binding?: string; name?: string };
type EnvBlock = {
  vars?: Record<string, string>;
  d1_databases?: Binding[];
  r2_buckets?: Binding[];
  ratelimits?: Binding[];
  assets?: { binding?: string };
};
type Wrangler = EnvBlock & { env?: Record<string, EnvBlock> };

// JSONC to JSON: strip comments outside strings, then trailing commas.
function parseJsonc(text: string): unknown {
  let out = "";
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? "";
    if (inString) {
      out += ch;
      if (ch === "\\") out += text[++i] ?? "";
      else if (ch === '"') inString = false;
    } else if (ch === '"') {
      inString = true;
      out += ch;
    } else if (ch === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      out += "\n";
    } else if (ch === "/" && text[i + 1] === "*") {
      i = text.indexOf("*/", i + 2) + 1;
    } else {
      out += ch;
    }
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, "$1"));
}

const config = parseJsonc(wranglerText) as Wrangler;
// Top-level settings are the local environment. Assets are not inheritable per env in our config,
// so every environment takes the top-level assets binding.
const ENVS: Record<string, EnvBlock> = {
  local: config,
  preview: config.env?.["preview"] ?? {},
  production: config.env?.["production"] ?? {},
};

function bindingsOf(block: EnvBlock): string[] {
  return [
    config.assets?.binding,
    ...(block.d1_databases ?? []).map((b) => b.binding),
    ...(block.r2_buckets ?? []).map((b) => b.binding),
    ...(block.ratelimits ?? []).map((b) => b.name),
  ].filter((b): b is string => typeof b === "string");
}

describe("C11 worker env", () => {
  it("types every binding, var and secret, and nothing else", () => {
    expectTypeOf<keyof Env>().toEqualTypeOf<
      (typeof BINDINGS)[number] | (typeof VARS)[number] | (typeof SECRETS)[number] | Optional
    >();
    expectTypeOf<Env["ENVIRONMENT"]>().toEqualTypeOf<Health["env"]>();
    expectTypeOf<Env["DB"]>().toEqualTypeOf<D1Database>();
    expectTypeOf<Env["IMAGES_DB"]>().toEqualTypeOf<D1Database | undefined>();
    expectTypeOf<Env["IMAGES"]>().toEqualTypeOf<R2Bucket | undefined>();
    expectTypeOf<Env["RATE_LIMITER"]>().toEqualTypeOf<RateLimit>();
    expectTypeOf<Env["ASSETS"]>().toEqualTypeOf<Fetcher>();
    expect(wranglerText).toContain('"name": "slop-bowl-club"');
  });

  for (const [name, block] of Object.entries(ENVS)) {
    it(`matches the ${name} bindings and vars in wrangler.jsonc`, () => {
      expect(bindingsOf(block).sort()).toEqual([...BINDINGS].sort());
      expect(Object.keys(block.vars ?? {}).sort()).toEqual([...VARS].sort());
      expect(block.vars?.["ENVIRONMENT"]).toBe(name);
      expect(block.vars?.["SITE_ORIGIN"]).toMatch(/^https?:\/\/[^/]+$/);
    });

    it(`binds exactly one image store and never a secret as a var in ${name}`, () => {
      const stores = bindingsOf(block).filter((b) => b === "IMAGES_DB" || b === "IMAGES");
      expect(stores).toHaveLength(1);
      for (const s of SECRETS) {
        expect(Object.keys(block.vars ?? {})).not.toContain(s);
        expect(bindingsOf(block)).not.toContain(s);
      }
    });
  }

  it("gives the test runtime the local bindings and vars", () => {
    const e = env as unknown as Env;
    expect(e.ENVIRONMENT).toBe("local");
    expect(typeof e.SITE_ORIGIN).toBe("string");
    expect(typeof e.TURNSTILE_HOSTS).toBe("string");
    expect(typeof e.DB.prepare).toBe("function");
    expect(typeof e.IMAGES_DB?.prepare).toBe("function");
    expect(typeof e.RATE_LIMITER.limit).toBe("function");
    expect(typeof e.ASSETS.fetch).toBe("function");
  });
});
