# Open decisions for the owner

As of 2026-12-02, after the factory setup. These are ordered by **when they block work**. Each has a recommendation; agree with it, or pick another option. Decisions already made in the spec (the name, rendering approach A, Cloudflare + D1, community ratings) are not repeated here.

## Status (2026-12-02)

**Owner rule for the proof of concept:** take every recommendation below unless it costs money. Anything the zero-cost rule turns into a new choice goes back to the owner, one item at a time.

**Accepted as recommended:**
- D1 `claude setup-token`; D3 the owner merges every PR in Waves 0 and 1; D6 MIT.
- D2 D1 blob storage; D8 the bit-packed wire format; D9 system fonts until D10; D11 3 agents.
- D10 a short brand session before T21; D13 synthesized sounds.
- D-ImageGen (owner, 2026-12-03): FLUX.1-schnell **hosted on Cloudflare Workers AI** (`@cf/black-forest-labs/flux-1-schnell`), the **main** source of clean art. No local model download. T18 builds `npm run art:generate` and a manual GitHub Actions workflow `art-generate.yml` that runs it: generate top-down through the Workers AI REST API, cut out with BiRefNet (MIT) on the runner, normalize, and produce per-item piece cutouts for the build animation; the kits come back as a workflow artifact for review and commit.
  - **Cost:** Workers Free includes 10,000 neurons a day and hard-stops beyond it (requests fail, nothing bills). A 1024x1024 image at 4 steps is 4 tiles x 4.8 + 4 steps x 9.6 = about 58 neurons, so about 170 images a day.
  - **Token:** a Cloudflare API token scoped to Workers AI only, stored in 1Password and set as the `art` environment secret `CLOUDFLARE_AI_TOKEN` by `op ... | gh secret set`. The owner creates it.
  - **Terms:** the hosted model is covered by Black Forest Labs' terms (bfl.ai/legal/terms-of-service), not only the Apache-2.0 weights license. The owner confirms commercial use of the output before T44a to T44d ship art.
  - **Reruns:** the REST example accepts `seed`, but the parameter list documents only `prompt` and `steps`. T18 verifies that a fixed seed reproduces an image; if not, the kit sidecar records the prompt and keeps the chosen output as the source of truth.
- D12 (owner, 2026-12-02): **Wikimedia Commons only** for the PoC. No Pexels account.
- D14 (owner, 2026-12-02): **emulated devices only.** T19, T20 and T47 run on Playwright's `Pixel 7` (Chromium) and `iPhone 13` (WebKit) profiles with CPU throttling. The owner has a Pixel and an iPhone for an optional smoke check. Known gap: emulation does not reproduce real GPU frame timing or iOS hardware video encoding, so those numbers are estimates.
- D4 checked 2026-12-02 in the dashboard (Billing > Subscriptions): **Workers Free, active**. Other subscriptions: R2 Paid ($0 base, usage-billed; not used by this project), Teams Free, one Free zone. The page also has a **Spend limits (beta)** tab worth checking for R2.
- D5 stay on `workers.dev` (no domain purchase; the WAF rule stays dropped); D7 PR previews on test keys.

**Waiting on the owner (zero-cost rule):**

**Owner actions (free, need your hands):** run `claude setup-token`; install the Claude GitHub App on the repo; D15 USPTO search before launch.

## Roadmap (after the PoC)

- Pexels API (free account and key in 1Password) for more real photos (D12).
- Real-device performance pass on the owner's Pixel and iPhone, or a device cloud, before a public launch (D14).
- Revisit R2 storage and a custom domain if the PoC earns it (D2, D5).

## Blocks Wave 0 (needed before the first code PR merges)

| # | Decision | Why it matters | Options | Recommendation |
|---|---|---|---|---|
| D1 | **Claude-in-CI authentication** | `claude.yml` and `claude-review.yml` need a credential | (a) `claude setup-token` subscription OAuth token: $0, uses your Max quota, tied to your account; (b) Anthropic API key: billed per token | **(a)**. You run `claude setup-token` once (a browser consent step); I store the token in 1Password and GitHub |
| D3 | **Who merges** | the factory throughput versus your review load | (a) you merge every PR; (b) auto-merge for low-risk lanes (contracts excluded) once all checks and the Claude review pass | **(a) for Waves 0 and 1**, then revisit (b) for `lib` and `art` lanes after a few clean waves |
| D4 | **Workers plan check** | zero cost holds only on **Workers Free**; your account already has a card on file (R2 is enabled for another project) | confirm Free; or, if it is on Paid ($5/month), accept that or move this project to a separate free account | confirm **Free** in the dashboard (Workers & Pages > Plans); I can check it with Chrome if you want |
| D6 | **Repo license** | the repo is public and a portfolio piece | MIT; all rights reserved (no license); source-available | **MIT for code**; the photos keep their own licenses (already credited); the art kits get a note in `docs/credits.md` |

## Blocks Wave 1 or 2

| # | Decision | Why it matters | Options | Recommendation |
|---|---|---|---|---|
| D2 | **Image storage: R2 or D1 blobs** | the spec recommends R2. Since a card is on file, R2 is the only product here that could ever bill (the caps should keep it at $0, but "should" is not "cannot") | (a) D1 blob database, up to about 450 MB, about 2,300 images, then fallbacks; (b) R2, 10 GB free, could bill on runaway use | **(a) D1** for zero-cost certainty. The `ImageStore` contract makes a later switch to R2 a one-folder change. Needed before T31 (the spec says before build step 4) |
| D8 | **Wire format for the share code** | the spec fixes the fields but not the bit layout | the bit-packed layout pinned in [contracts.md](contracts.md#c3-codec-and-selection-rules-task-t07-implemented-by-t13) (43 characters at worst) or byte-aligned (about 55) | **bit-packed** as written. Codes are permanent once links are shared, so this is a one-way door; confirm it |
| D9 | **Fonts** | type is part of the brand; it must be self-hosted (the CSP blocks font CDNs) and licensed for free use | any OFL font (for example a rounded display face plus a neutral sans) | pick in D10's brand pass; until then, use system fonts with frozen token names |
| D11 | **Concurrency ceiling** | parallel agents share your Max 5x quota with your other projects | 2, 3 or 4 implementer agents at once | **3**, raised to 4 during Wave 3 if the quota allows |

## Blocks Wave 3 (UI and art)

| # | Decision | Why it matters | Options | Recommendation |
|---|---|---|---|---|
| D10 | **Brand direction:** logo, palette, voice | the token values (not the names) and the F04 look depend on it. The spec's brief is "bright, playful, appetizing, not grungy" | do a brand session (`design-consultation`) now; or let the builder choose and revisit | do a short brand session **before T21 starts**; the tokens are a one-file change either way |
| D-ImageGen | **Image generator** for the assets stock photos cannot cover (seitan, tempeh, paneer, piece cutouts, sauce ramekins) | blocks T44a to T44d; the spec needs it "before build step 2 finishes" | must be free and allow commercial use of its output: for example a local open-weights model (FLUX.1-schnell, Apache-2.0) run on your Mac; avoid hosted tools whose free-tier terms forbid commercial use or train on uploads | **FLUX.1-schnell on Workers AI** (free daily allocation, hard-capped on Workers Free, $0; owner chose it 2026-12-03 over the local model); record the model, prompt and seed per asset |
| D12 | **Real photo sourcing:** Unsplash and Pexels | the spec's preferred sources; the placeholders came from Wikimedia Commons because Unsplash's endpoint refused automation | (a) you or I pick photos by hand in the browser; (b) use the Pexels API (free key); (c) keep Commons where it passes the checklist | **(b) plus (c)**: a free Pexels API key stored in 1Password, and Commons photos kept where they pass |
| D13 | **Sound assets** | the spec says "synthesized or CC0" | synthesize with Web Audio (no files) or use CC0 packs | **synthesize**: no licensing and smaller payload |
| D14 | **Test device** for the motion and video spikes (T19, T20, T47) | the spec needs "a mid-range phone" and "an iPhone 12-class device"; CI cannot stand in for these | your phone(s): which models? | name the phones you have; if there is none older than the current generation, use Chrome CPU throttling plus BrowserStack's free open-source plan, if it is still offered |

## Can wait (does not block M1 building)

| # | Decision | Notes |
|---|---|---|
| D5 | **Custom domain** | `slopbowlclub.com` costs about $11/year, which breaks the zero-cost rule. The site stays on `workers.dev` until you decide. Without a zone, the spec's WAF rate-limit rule is dropped, and the in-Worker limits remain |
| D7 | **Preview Turnstile** | per-PR preview URLs cannot all be listed on one widget, so PR previews use always-pass test keys. Production verifies for real. Accept, or test Turnstile only on the base preview URL |
| D15 | **Trademark check** | the spec notes "a direct USPTO search was not completed". Do it before any public launch push |
| D16 | **Social handles and `docs/social.md`** | the handles were free on 2026-11-30, and you register them yourself. Content ideas were deferred until after design approval |
| D17 | **M2 go/no-go** | the plan has M2 tasks T48 to T52, labeled `m2` and held in Jira until M1 ships |
| D18 | **Native apps** | per the spec, decide after M1 has real users |

## Corrections to the spec found during this setup

These are not choices, but you should know about them. Each is fixed in the docs on this branch:

- The spec's token scope ("scoped to this Worker, its D1 databases") is not possible: Cloudflare tokens scope to the account. [cloudflare.md](cloudflare.md) uses the narrowest account permissions instead.
- The image blob column is `jpg`, not `png`, because previews are JPEG (the spec's own text). Fixed in the spec.
- `mp4-muxer` (named in the spec) is deprecated in favor of Mediabunny. T45 uses Mediabunny.
- The spec's example id `rice-jas` is superseded by the placeholder ids (`rice-jasmine`).
- The repo convention changes from direct-to-`main` to PRs (your call). This is recorded in `AGENTS.md`.
- The Jira epic and tasks live in **SUMMIT**, because there is no Slop Bowl project. They can move to a dedicated project if you create one.
