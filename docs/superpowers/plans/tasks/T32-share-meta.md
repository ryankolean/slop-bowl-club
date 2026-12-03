# T32: `/s/` share meta (HTMLRewriter) (SUMMIT-489)

Branch `t32-share-meta`. Contract: [C11](../../../factory/contracts.md#c11-http-api-worker-env-and-storage-task-t12) (`GET /s/:code`).

**Done when:** the OG tags per spec; `noindex`; Review Focus 3; `/s/` CPU at 10 ms or less.

## Owns

- `worker/meta.ts`, `tests/worker/share-meta.test.ts`, this plan
- one call in `worker/router.ts` `shareShell` (T31 hand-off; the only edit there)

## Steps

- [x] **Step 1:** orient (AGENTS.md, CLAUDE.md, worker and tests rules, plan T32 rows and Review Focus 3, the spec's Sharing, Codec and Security sections, C11, T31's router and plan). Baseline `npm run verify` green at `070c8e2`.
- [x] **Step 2:** failing tests in `tests/worker/share-meta.test.ts`, through the Worker entry with a stub `ASSETS` serving a copy of `index.html`'s head:
  - a valid canonical code gets `og:title` = `bowlName`, `og:description` with ingredients, kcal / P / C / F and allergens, absolute `og:image` = `${SITE_ORIGIN}/img/v<ART_VERSION>/<code>.jpg`, `robots` `noindex` and the `X-Robots-Tag` header;
  - Review Focus 3: percent-encoded slashes, unicode, 97+ characters, `<script>`, a non-canonical code, rules-breaking and retired codes all get 200, the default tags, `noindex`, and no reflected input;
  - bowl-derived text with `&`, `"`, `<` and `>` is escaped in the attribute;
  - CPU: the meta derivation for every archetype, timed over many iterations, stays under 10 ms per request.
- [x] **Step 3:** `worker/meta.ts` (`shareMeta`, `rewriteShareMeta`), then the `shareShell` call in `router.ts`.
- [x] **Step 4:** `npm run verify`.
- [x] **Step 5:** commit, PR with evidence, watch CI.

## Decisions

- **Invalid, non-canonical or retired code: 200 with the default tags plus `noindex`**, never a 404. The spec's Codec section ("the Worker returns 200 with the default OG tags") and C11 ("always 200") both say so; the SPA shows "This bowl hit the floor". Non-canonical codes get the defaults because Review Focus 3 says so and because `/img/` can only ever store the canonical key.
- **Retired items:** `decode()` accepts them so the SPA can still render old links, but the spec's API section rejects retired codes on the server, and the image upload (T33) will never store a preview for one. So `/s/` treats a code with any retired item as invalid for meta (default tags) and does not advertise an image URL that can never exist. The SPA still renders the bowl.
- **The code is never URL-decoded.** A base64url code never needs percent-encoding, so anything with `%`, unicode or punctuation fails the codec's alphabet check before any decoding work. No request text reaches the HTML: on the valid path the only request-derived value is the code inside `og:image`, and it has passed the alphabet and canonical checks.
- **Escaping:** values are HTML-escaped (`&`, `"`, `'`, `<`, `>`) and inserted with `setAttribute(..., { html: true })`, so lol-html writes them verbatim instead of escaping a second time. Today's names and catalog text are clean; the escape is defense in depth per the spec's Security section.
- **Description format:** `Base, protein, veg, sauce names. 640 kcal, P 42 g, C 71 g, F 19 g. Contains soy, sesame.` (or `No major allergens.`). Macros use `roundMacros`, so they match the Reveal.
- **CPU:** measured in the worker test pool (workerd), with `performance.now()` around 200 runs of `shareMeta` for every archetype and 200 runs of derive plus rewrite plus reading the body. Wall time in one isolate bounds CPU from above: about 0.02 ms per derive and 0.1 ms per request, against the 10 ms budget. `wrangler dev` locally does not report per-request CPU, so the test is the evidence. No D1 or network call on this path.
