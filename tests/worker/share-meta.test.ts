// T32: /s/:code serves the SPA shell with share meta (spec, Sharing and Codec; C11; Review Focus 3).
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ART_VERSION } from "../../src/art/version.ts";
import type { Bowl } from "../../src/contracts/domain.ts";
import { ARCHETYPES, componentById, ingredientById } from "../../src/data/index.ts";
import { decode, encode } from "../../src/lib/codec.ts";
import { bowlName } from "../../src/lib/name.ts";
import { escapeAttr, rewriteShareMeta, shareMeta } from "../../worker/meta.ts";
import { call, migrate, testEnv } from "./helpers.ts";

const shellFiles = import.meta.glob("../../index.html", {
  query: "?raw",
  import: "default",
  eager: true,
});
const SHELL = Object.values(shellFiles)[0] ?? "";

const assets = {
  fetch: () =>
    Promise.resolve(
      new Response(SHELL, { headers: { "content-type": "text/html; charset=utf-8" } }),
    ),
} as unknown as Fetcher;

const env = testEnv({ ASSETS: assets });
const ORIGIN = env.SITE_ORIGIN;

function content(html: string, attr: "name" | "property", key: string): string | undefined {
  const re = new RegExp(`<meta\\s+${attr}="${key}"\\s+content="([^"]*)"`);
  return re.exec(html)?.[1];
}

function defaults(): Record<string, string | undefined> {
  return {
    title: content(SHELL, "property", "og:title"),
    description: content(SHELL, "property", "og:description"),
    image: content(SHELL, "property", "og:image"),
  };
}

async function share(code: string): Promise<{ res: Response; html: string }> {
  const res = await call(`http://localhost/s/${code}`, undefined, env);
  return { res, html: await res.text() };
}

// The C3 wire format without encode's sorting, so tests can build valid-but-non-canonical and
// rules-breaking codes that encode() refuses to produce.
function rawCode(bowl: Bowl): string {
  const bits: number[] = [];
  const put = (v: number, n: number): void => {
    for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1);
  };
  const portion = { light: 0, regular: 1, extra: 2 } as const;
  put(1, 8);
  for (const step of ["base", "protein", "veg"] as const) {
    put(bowl[step].length, 4);
    for (const p of bowl[step]) {
      put(ingredientById(p.id)?.code ?? 0, 8);
      put(portion[p.portion], 2);
    }
  }
  put(bowl.sauces.length, 4);
  for (const s of bowl.sauces) {
    put(s.length, 4);
    for (const id of s) put(componentById(id)?.code ?? 0, 8);
  }
  while (bits.length % 8 !== 0) bits.push(0);
  while (bits.length % 6 !== 0) bits.push(0);
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let out = "";
  for (let i = 0; i < bits.length; i += 6) {
    out += A.charAt(bits.slice(i, i + 6).reduce((v, b) => (v << 1) | b, 0));
  }
  return out;
}

const withSauce = ARCHETYPES.find((a) => a.bowl.sauces.some((s) => s.length >= 2));
if (!withSauce) throw new Error("fixture: no archetype with a two-component sauce");
const VALID = ARCHETYPES[0]?.bowl ?? withSauce.bowl;
const VALID_CODE = encode(VALID);

beforeEach(async () => {
  await migrate();
});

describe("share meta for a valid bowl", () => {
  it("injects the bowl's name, summary and absolute preview image", async () => {
    const { res, html } = await share(VALID_CODE);
    expect(res.status).toBe(200);
    expect(content(html, "property", "og:title")).toBe(escapeAttr(bowlName(VALID)));
    const description = content(html, "property", "og:description") ?? "";
    expect(description).toMatch(/\d+ kcal, P \d+ g, C \d+ g, F \d+ g\./);
    expect(description).toMatch(/(Contains [a-z ,]+|No major allergens)\.$/);
    const first = ingredientById(VALID.base[0]?.id ?? "")?.name ?? "";
    expect(description.startsWith(escapeAttr(first))).toBe(true);
    expect(content(html, "property", "og:image")).toBe(
      `${ORIGIN}/img/v${ART_VERSION}/${VALID_CODE}.jpg`,
    );
  });

  it("marks the page noindex in the robots meta and the header", async () => {
    const { res, html } = await share(VALID_CODE);
    expect(content(html, "name", "robots")).toBe("noindex");
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
  });

  it("gives every archetype bowl its own meta", () => {
    for (const a of ARCHETYPES) {
      const meta = shareMeta(encode(a.bowl), ORIGIN);
      expect(meta?.title).toBe(bowlName(a.bowl));
    }
  });
});

describe("hostile or odd share codes (Review Focus 3)", () => {
  const nonCanonical = (): string => {
    const sauces = withSauce.bowl.sauces.map((s) =>
      [...s].sort((x, y) => (componentById(y)?.code ?? 0) - (componentById(x)?.code ?? 0)),
    );
    const code = rawCode({ ...withSauce.bowl, sauces });
    expect(decode(code).ok).toBe(true);
    expect(code).not.toBe(encode(withSauce.bowl));
    return code;
  };
  const brokenRules = (): string => {
    const code = rawCode({ ...VALID, base: [] });
    expect(decode(code)).toEqual({ ok: false, error: "rules" });
    return code;
  };

  const cases: [label: string, path: () => string, echo: string][] = [
    ["a percent-encoded slash", () => "abc%2Fdef", "abc"],
    ["unicode", () => encodeURIComponent("zqxwü\u{1f35c}"), "zqxw"],
    ["97 characters", () => "A".repeat(97), "A".repeat(97)],
    ["a script tag", () => encodeURIComponent("<script>alert(1)</script>"), "alert(1)"],
    ["a raw quote and angle brackets", () => '"><img src=x onerror=alert(2)>', "onerror"],
    ["valid but non-canonical", nonCanonical, ""],
    ["a code that breaks the selection rules", brokenRules, ""],
    ["an unknown codec version", () => "AAAA", "AAAA"],
  ];

  for (const [label, path, echo] of cases) {
    it(`answers ${label} with 200, the default tags and noindex`, async () => {
      const code = path();
      const { res, html } = await share(code);
      expect(res.status).toBe(200);
      const d = defaults();
      expect(content(html, "property", "og:title")).toBe(d["title"]);
      expect(content(html, "property", "og:description")).toBe(d["description"]);
      expect(content(html, "property", "og:image")).toBe(d["image"]);
      expect(content(html, "name", "robots")).toBe("noindex");
      expect(res.headers.get("x-robots-tag")).toBe("noindex");
      if (echo) expect(html).not.toContain(echo);
      expect(html).not.toContain(code);
    });
  }

  describe("a retired item", () => {
    const id = VALID.protein[0]?.id ?? "";
    afterEach(() => {
      const item = ingredientById(id);
      if (item) delete item.retired;
    });

    it("still decodes but gets the default tags, since no preview can be stored for it", async () => {
      const item = ingredientById(id);
      if (!item) throw new Error("fixture: no protein pick");
      item.retired = true;
      expect(decode(VALID_CODE).ok).toBe(true);
      const { res, html } = await share(VALID_CODE);
      expect(res.status).toBe(200);
      expect(content(html, "property", "og:title")).toBe(defaults()["title"]);
      expect(content(html, "property", "og:image")).toBe(defaults()["image"]);
      expect(content(html, "name", "robots")).toBe("noindex");
    });
  });
});

describe("escaping", () => {
  it("escapes HTML-significant characters in bowl-derived text", () => {
    expect(escapeAttr(`a&b"c'd<e>f`)).toBe("a&amp;b&quot;c&#39;d&lt;e&gt;f");
  });

  it("writes escaped values once into the attributes, never raw markup", async () => {
    const hostile = `Slop "&" <script>alert(3)</script>`;
    const res = rewriteShareMeta(
      new Response(SHELL, { headers: { "content-type": "text/html" } }),
      {
        title: hostile,
        description: hostile,
        image: `${ORIGIN}/img/v1/x.jpg?"><b>`,
      },
    );
    const html = await res.text();
    expect(html).not.toContain("<script>alert(3)");
    expect(html).not.toContain('"><b>');
    expect(content(html, "property", "og:title")).toBe(escapeAttr(hostile));
    expect(html).not.toContain("&amp;amp;");
  });
});

describe("CPU budget", () => {
  it("derives and rewrites share meta well under 10 ms per request", async () => {
    const codes = ARCHETYPES.map((a) => encode(a.bowl));
    const runs = 200;
    const t0 = performance.now();
    for (let i = 0; i < runs; i++) {
      for (const code of codes) shareMeta(code, ORIGIN);
    }
    const perMeta = (performance.now() - t0) / (runs * codes.length);

    const r0 = performance.now();
    for (let i = 0; i < runs; i++) {
      const res = rewriteShareMeta(new Response(SHELL), shareMeta(VALID_CODE, ORIGIN));
      await res.text();
    }
    const perRequest = (performance.now() - r0) / runs;
    // Wall time in one isolate, so it bounds CPU from above (measured about 0.02 ms per derive
    // and 0.1 ms per derive plus rewrite on an M-series Mac).
    expect(perMeta).toBeLessThan(10);
    expect(perRequest).toBeLessThan(10);
  });
});
