// T51: /b/:id serves the SPA shell with the published bowl's share meta, rating included (spec,
// Sharing > Link previews; API table). Anything that is not a stored bowl keeps the defaults.
import { beforeEach, describe, expect, it } from "vitest";
import { ART_VERSION } from "../../src/art/version.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import { encode } from "../../src/lib/codec.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import { ratingLine } from "../../worker/m2/published-meta.ts";
import { shareMeta } from "../../worker/meta.ts";
import { baseEnv, call, migrate, testEnv } from "./helpers.ts";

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

const BOWL = ARCHETYPES[0]?.bowl;
if (!BOWL) throw new Error("fixture: no archetype");
const CODE = encode(BOWL);
const ID = "pubBowl0001";
const FRESH = "pubBowl0002";

function content(html: string, attr: "name" | "property", key: string): string | undefined {
  const re = new RegExp(`<meta\\s+${attr}="${key}"\\s+content="([^"]*)"`);
  return re.exec(html)?.[1];
}

async function page(path: string): Promise<{ res: Response; html: string }> {
  const res = await call(`http://localhost${path}`, undefined, env);
  return { res, html: await res.text() };
}

async function seed(id: string, code: string, sum: number, count: number): Promise<void> {
  await baseEnv.DB.prepare(
    `INSERT INTO bowls (id, code, name, protein_family, diet, allergens, kcal, protein_g, carbs_g,
       fat_g, rating_sum, rating_count, created_at)
     VALUES (?1, ?2, 'Stored', 'soy', 'vegan', 0, 500, 30, 50, 15, ?3, ?4, 1)`,
  )
    .bind(id, code, sum, count)
    .run();
}

beforeEach(async () => {
  await migrate();
  await baseEnv.DB.prepare("DELETE FROM bowls").run();
  await seed(ID, CODE, 167, 38);
});

describe("GET /b/:id", () => {
  it("puts the bowl's name, summary, rating and preview image in the OG tags", async () => {
    const { res, html } = await page(`/b/${ID}`);
    expect(res.status).toBe(200);
    const meta = shareMeta(CODE, ORIGIN);
    expect(content(html, "property", "og:title")).toBe(deriveBowl(BOWL).name);
    const description = content(html, "property", "og:description") ?? "";
    expect(description.startsWith(meta?.description.slice(0, 20) ?? "?")).toBe(true);
    expect(description).toContain("kcal");
    expect(description).toContain("Rated 4.4 of 5 spoons from 38 ratings.");
    expect(content(html, "property", "og:image")).toBe(
      `${ORIGIN}/img/v${ART_VERSION}/${CODE}.jpg`,
    );
    expect(content(html, "name", "robots")).toBe("noindex");
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("says a bowl with no votes has no spoons yet", async () => {
    await seed(FRESH, encode(ARCHETYPES[1]?.bowl ?? BOWL), 0, 0);
    const { html } = await page(`/b/${FRESH}`);
    expect(content(html, "property", "og:description")).toContain("No spoons yet.");
  });

  it.each([
    ["an unknown id", "/b/nopeNope000"],
    ["a malformed id", "/b/short"],
    ["a script", `/b/${encodeURIComponent("<script>alert(1)</script>")}`],
    ["unicode", `/b/${encodeURIComponent("bowléééééé")}`],
  ])("keeps the default tags, 200 and noindex for %s", async (_, path) => {
    const { res, html } = await page(path);
    expect(res.status).toBe(200);
    expect(content(html, "property", "og:title")).toBe(content(SHELL, "property", "og:title"));
    expect(content(html, "property", "og:image")).toBe(content(SHELL, "property", "og:image"));
    expect(content(html, "name", "robots")).toBe("noindex");
    expect(html).not.toContain("<script>alert");
  });

  it("still serves the shell when the bowls table is missing", async () => {
    await baseEnv.DB.prepare("ALTER TABLE bowls RENAME TO bowls_gone").run();
    try {
      const { res, html } = await page(`/b/${ID}`);
      expect(res.status).toBe(200);
      expect(content(html, "property", "og:title")).toBe(content(SHELL, "property", "og:title"));
    } finally {
      await baseEnv.DB.prepare("ALTER TABLE bowls_gone RENAME TO bowls").run();
    }
  });

  it("words the rating line in spoons, singular for one vote", () => {
    expect(ratingLine(5, 1)).toBe("Rated 5.0 of 5 spoons from 1 rating.");
    expect(ratingLine(0, 0)).toBe("No spoons yet.");
  });
});
