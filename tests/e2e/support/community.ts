import { test as base, expect, type Page } from "@playwright/test";
import type { PublishRes } from "../../../src/contracts/api.ts";
import { HEADERS } from "../../../src/contracts/constants.ts";
import type { Bowl, Pick, Portion, ProteinFamily } from "../../../src/contracts/domain.ts";
import { ARCHETYPES, INGREDIENTS } from "../../../src/data/index.ts";
import { encode } from "../../../src/lib/codec.ts";
import { deriveBowl } from "../../../src/lib/derive.ts";

// T02b: e2e against the real Worker and its migrated local D1. The database in .wrangler/state
// outlives a run, so every test publishes bowls no earlier run stored, acts as its own client and
// deletes what it published. Local and CI bundles carry no Turnstile site key, so the client sends
// Cloudflare's dummy token, and the Worker checks it against the always-pass test secret.
export const TEST_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";
/**
 * How long to wait for what a publish or a rating changes on screen. Both writes call Cloudflare's
 * siteverify from the Worker, which may take up to its own 5 s bound (worker/turnstile.ts) on a cold
 * or loaded run: the same as Playwright's default expect timeout, which leaves no room.
 */
export const API_WAIT = { timeout: 15_000 };
// The admin key in .dev.vars.example, which CI and local runs copy to .dev.vars.
const ADMIN_KEY = "dev";

const PORTIONS: readonly Portion[] = ["light", "regular", "extra"];
const VEG = INGREDIENTS.filter((i) => i.step === "veg" && i.retired !== true).map((i) => i.id);

const randomInt = (n: number): number => Math.floor(Math.random() * n);
const portion = (): Portion => PORTIONS[randomInt(PORTIONS.length)] ?? "regular";
const repick = (picks: readonly Pick[]): Pick[] =>
  picks.map((p) => ({ id: p.id, portion: portion() }));

export type TestBowl = { code: string; name: string; family: ProteinFamily };

/**
 * A bowl no earlier run has published: an archetype's base, protein and sauces with random portions
 * and four random veg in random order (millions of codes per archetype). `family` limits the
 * archetypes to that protein family.
 */
export function uniqueBowl(family?: ProteinFamily): TestBowl {
  const pool = ARCHETYPES.filter((a) => !family || deriveBowl(a.bowl).family === family);
  const archetype = pool[randomInt(pool.length)];
  if (!archetype) throw new Error(`no archetype for family ${String(family)}`);
  const veg = [...VEG];
  for (let i = veg.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [veg[i], veg[j]] = [veg[j] ?? "", veg[i] ?? ""];
  }
  const bowl: Bowl = {
    base: repick(archetype.bowl.base),
    protein: repick(archetype.bowl.protein),
    veg: veg.slice(0, 4).map((id) => ({ id, portion: portion() })),
    sauces: archetype.bowl.sauces,
  };
  const d = deriveBowl(bowl);
  return { code: encode(bowl), name: d.name, family: d.family };
}

const randomIp = (): string =>
  `10.${String(randomInt(256))}.${String(randomInt(256))}.${String(1 + randomInt(254))}`;

export type Community = {
  /** This test's client address, sent as CF-Connecting-IP. */
  ip: string;
  /** Publishes through the real API (not the UI) and returns the new bowl's id. */
  publish: (bowl: TestBowl) => Promise<string>;
};

/**
 * Every test is its own client: its page's `/api/*` requests and its API calls carry a random
 * CF-Connecting-IP. `wrangler dev` keeps a client-sent CF-Connecting-IP (Cloudflare sets it in
 * production), so the Worker's per-IP publish and rating limits apply unchanged, but a test never
 * shares a bucket with another test or an earlier run. Bowls the test published, through the page
 * or the API, are deleted after it with the admin route.
 */
export const test = base.extend<{ community: Community }>({
  community: [
    async ({ page, request }, use) => {
      const ip = randomIp();
      const published = new Set<string>();
      const reading: Promise<unknown>[] = [];
      await page.route("**/api/**", (route) =>
        route.continue({ headers: { ...route.request().headers(), "cf-connecting-ip": ip } }),
      );
      page.on("response", (res) => {
        const req = res.request();
        if (req.method() !== "POST" || new URL(res.url()).pathname !== "/api/bowls") return;
        if (res.status() !== 201) return;
        reading.push(
          res
            .json()
            .then((body: PublishRes) => published.add(body.id))
            .catch(() => undefined),
        );
      });
      const publish = async (bowl: TestBowl): Promise<string> => {
        const res = await request.post("/api/bowls", {
          headers: { "cf-connecting-ip": ip, [HEADERS.anonId]: crypto.randomUUID() },
          data: { code: bowl.code, turnstile: TEST_TOKEN },
        });
        expect(res.status(), await res.text()).toBe(201);
        const { id } = (await res.json()) as PublishRes;
        published.add(id);
        return id;
      };
      await use({ ip, publish });
      await Promise.all(reading);
      for (const id of published) {
        const res = await request.delete(`/api/bowls/${id}`, {
          headers: { [HEADERS.adminKey]: ADMIN_KEY },
        });
        expect([204, 404]).toContain(res.status());
      }
    },
    // Every test in a file that imports this `test` is isolated, whether or not it publishes.
    { auto: true },
  ],
});

export { expect };

/** Console errors and uncaught page errors, for a test to expect none. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}
