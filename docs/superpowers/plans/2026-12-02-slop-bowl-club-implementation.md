# Slop Bowl Club Implementation Plan (master work queue)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship M1 (the builder) and then M2 (community) of Slop Bowl Club from the approved spec. The build runs as a parallel agent "software factory": one task per worktree, one PR per task, merged after CI passes.

**Architecture:** The app is a Vite + React + TypeScript SPA. The Cloudflare Worker serves the static assets plus a small API on D1. Pure TypeScript modules (`src/contracts`, `src/data`, `src/lib`) are shared by the browser, the Worker and the Node build scripts. Interfaces are frozen as contracts in Wave 1 ([docs/factory/contracts.md](../../factory/contracts.md)), so later waves can be built in parallel against them.

**Tech Stack:** Node 26 LTS, npm, Vite, React 19, TypeScript (strict), GSAP + `@gsap/react`, Vitest, `@cloudflare/vitest-pool-workers`, Playwright, Wrangler, D1, Turnstile, `@resvg/resvg-js`, GitHub Actions, `anthropics/claude-code-action@v1`.

**Spec:** [docs/superpowers/specs/2026-11-30-slop-bowl-club-design.md](../specs/2026-11-30-slop-bowl-club-design.md). Factory docs: [docs/factory/](../../factory/).

**Shape of this plan:** the spec covers several subsystems: data and logic, art, motion, UI, the Worker, sharing, pages and M2. This master plan is the work queue: every task, what it owns, what it consumes and produces, and its "Done when" contract. It maps 1:1 to Jira tasks in the SUMMIT project under one epic. When an agent picks up a task, it first writes that task's bite-sized TDD plan with superpowers:writing-plans to `docs/superpowers/plans/tasks/<Txx>-<slug>.md`, in the same PR, and then executes it. T01's detailed steps are already written in [docs/factory/scaffold.md](../../factory/scaffold.md).

## Global Constraints

- Zero cost:
  - Cloudflare Workers Free plan only, with no payment method on the account (see [cloudflare.md](../../factory/cloudflare.md)).
  - GitHub Free, on a public repo.
  - No paid APIs.
  - Claude in CI authenticates with the owner's subscription token, never an API key.
- Free-plan limits from the spec:
  - Worker: "100k Worker invocations per day", "10 ms CPU per request", bundle "under the 3 MB free limit".
  - D1: "5M rows read, 100k rows written per day, 500 MB per database".
- Performance budget:
  - "Initial JS under 200 KB gzipped".
  - "Lighthouse mobile Performance and Accessibility at 90 or above".
  - "about 150 SVG nodes max in the bowl".
  - "Animate only transform and opacity (plus DrawSVG stroke offset)".
- Every UI must pass at 375 / 768 / 1280 with no horizontal scroll at 375 (`document.documentElement.scrollWidth === clientWidth`).
- `prefers-reduced-motion` gets full coverage, as specified in the spec's Reduced motion section.
- Touch targets are at least 44 px. Allergen tag text contrast is at least 4.5:1.
- No user-written text anywhere. No accounts. No cookies.
- Shared modules stay pure: `src/contracts`, `src/data` and `src/lib` never import React, the DOM, `gsap` or `worker/` (an ESLint rule enforces this).
- Contracts and contract tests change only in `contract-change` PRs ([contracts.md](../../factory/contracts.md#contract-change-protocol)).
- Git:
  - Conventional commits.
  - One task per branch, named `t<NN>-<slug>`, in its own worktree.
  - PR title `<type>(T<NN>): <summary>` with the Jira key in the body.
  - Merge only with CI green.
  - No `--no-verify`, no force-push to `main`.
- Secrets live in 1Password. GitHub and Wrangler get them through `op` pipes. Never commit `.dev.vars`, `.env` or tokens.

## Ownership rules

The CI review (REVIEW.md item 2) flags every edit outside the task's Owns entry, and each flag waits on the owner. These rules keep every task able to finish without one.

1. **Owns is complete.** A task's Owns entry is every existing file it may write. It may also create new files: tests, fixtures under `src/dev/fixtures/`, baselines for its own new fixtures, task plans under `docs/superpowers/plans/tasks/`, and `package.json` plus the lockfile for new dependencies (listed in the PR body).
2. **Ownership transfers after merge.** Once the original owner has merged, a later task may edit that file if, and only if, the later task's Owns entry lists it. Such entries carry an **edit scope** note that limits the change (for example "add a reveal mode only"). The review treats a listed file as owned by the listing task, within its edit scope.
3. **Never list an unmerged task's file.** If a running or queued task owns a file you need, depend on that task (so you start after it merges) or split the work. Two tasks that can run at the same time never list the same file.
4. **Regenerated files count.** A visual baseline that changes because of your code is an edit to that baseline, and a fixture whose `expect` you change is an edit to that fixture. List both.
5. **A discovered need is a docs PR, not a silent edit.** A task that finds it needs an unlisted file opens a small docs PR first, titled `docs: amend T<NN> owns`, that adds the file and its edit scope to the Owns entry, and links it from the code PR. The code PR may carry that plan edit as its first commit instead, and must say so in its body. If the file belongs to an unmerged task, stop and comment on Jira.
6. **Size tasks so Owns is complete at start.** Before writing its task plan, an agent reads every file its Done-when items integrate with. If its Owns entry is short of anything, rule 5 comes first. A task that would need more than one lane's files, or more than about 10 edit scopes, is split into lettered tasks (T30a, T30b) with disjoint Owns entries and explicit dependencies.
7. **Stable test ids.** Page modules keep their stub's `data-testid="page-<id>"`, and the Build page keeps every BuilderLayout zone id, so T21's router and shell tests pass unedited.

## Review Focus

These five inputs are implied by the spec but no contract test covers them; each line names the task that owns the pinning test:

1. **Rapid or interrupting input during motion.** Picking, unpicking and repicking an item inside one entrance, or tapping Next or a tab mid-replay, must leave one wedge, no orphan piece nodes, and `finishAll()` state. The pinning test is `tests/e2e/rapid-taps.spec.ts` in **T30d**.
2. **Storage unavailable or corrupt.** Covers private mode throwing, quota exceeded on `set`, `sbc:v1:myBowls` holding invalid JSON or an old shape, and a My bowls entry whose code no longer decodes. Expected: memory fallback, no crash, and the entry shown greyed with "Can't rebuild this one". Tests: `tests/unit/storage.test.ts` in **T17** and `tests/e2e/my-bowls-corrupt.spec.ts` in **T39**.
3. **Hostile or odd share codes.** Covers `/s/` codes with percent-encoded slashes, unicode, 97 or more characters, `<script>`, and valid but non-canonical codes. Expected: 200 with the default OG tags, escaped meta, the "This bowl hit the floor" screen, never a 500, and no reflected input. Test: `tests/worker/share-meta.test.ts` in **T32**.
4. **Filters that empty a step, or conflict with the bowl.** Covers a step the filters leave with no options, an item already in the bowl that the new filter excludes, and Surprise me with no archetype fitting. Expected: the "Nothing fits your filters" + Clear state on any step, the conflict warning on the wedge, and a valid random bowl. The current catalog never empties a step (Vegan plus all nine "Free of" allergens still leaves 7 bases, 3 proteins, 12 veggies and 2 sauce bases), so the empty state is proven on a stub catalog: `tests/unit/filter-bar.test.tsx` and the primitives e2e in `tests/e2e/filters.spec.ts` (**T23**), and `tests/unit/build-sauce-empty.test.tsx` for the sauce step on `/build` (**T30f**). `tests/e2e/filters-edge.spec.ts` in **T30d** pins real-catalog behavior (the strictest filters leave every step with only allowed cards, plus the conflict and Surprise me cases), and `tests/unit/surprise.test.ts` in **T16** covers the random bowl.
5. **Slow or failed assets and network.** Covers a photo 404 or slow decode, fonts timing out, going offline mid-upload and Turnstile failing to load. Expected: the dominant-color placeholder after 300 ms, a system font, the upload retrying once back online, silent upload failure, and the build still working. Tests: `tests/e2e/degraded.spec.ts` in **T36**, using Playwright route abort and offline emulation. The bowl half of "slow decode" (a new pick never shows its end state before its entrance) is pinned by **T25b**.

---

## How the queue runs (parallel safety)

- **Waves.** A task starts only when every task it depends on is merged to `main`. Tasks in the same wave with no dependency between them run in parallel.
- **File ownership.** Every file is owned by exactly one task at a time (the Owns column), and ownership moves to a later task only as the [Ownership rules](#ownership-rules) describe. A task may read anything but may only write its Owns entry and the new files rule 1 allows. The exceptions are `package.json` and the lockfile: adding a dependency is allowed and rebases cleanly, and the PR body lists every dependency added.
- **No shared lists.** The art manifest and the per-asset credits are generated at build time from per-item sidecars and are gitignored. Fixtures are collected with `import.meta.glob`. Routes are wired once by T21. A task may add new npm scripts and new files under `scripts/postbuild.d/` (run in order by `build`). It never edits existing ones.
- **Concurrency.** At most 4 implementer agents at once (Max 5x quota). The critical path takes priority: T01, then T05, then T06, then T07 and T08, then T13 to T16.
- **Flows before art (owner, 2026-12-03).** Placeholders carry every screen through Wave 5. The builder, sharing and page flows are built, tested and validated first, so the experience is smooth before anything is polished. Real art (T18a, T18, T44a to T44d) and the image generator (D-ImageGen) wait for Wave 6. No earlier task waits on real art or tunes its look to it.
- **Done means** that every "Done when" item has evidence in the PR, CI is green (including the visual and contract guards), the Claude review has no open blocking comments, and the owner has merged.

```
Wave 0  T01 -> T02 -> T03 -> T04                                   (serial, infra)
Wave 1  T05 -> {T06, T09, T10, T12} ; T06 -> {T07, T08} ; T09 -> T11 (contracts)
Wave 2  T13 T14 T15 T16 T17 | T19 T20 | T21a T46                  (logic, spikes, primitives, harness)
Wave 3  T21 T22 T23 T24 T26 T27 T28 T29 T40 ; T24 -> T25 -> T25b -> T25c
        all + T25 -> T30a -> T30b -> {T30c -> T30e, T30d (also T25b)}
        T30g -> T30i                                                (Back from the Reveal e2e taps cards through tapCard)
Wave 4  T31 -> {T32, T33, T34} ; T25 -> T35 -> {T36, T37}          (worker, sharing; T36 also T30c, T30d)
        T35 + T30e -> T35a                                          (export e2e against the app's w18)
        T11 + T35a -> T11a                                          (fixture ready flag waits for the page)
        T11a -> T11b                                                (popover fade finishes, fixture ready reset)
        T11b + T18a -> T11c                                         (overlay fades finish, fixture app keyed, rapid-taps deflake)
        T25b + T39a + T45 -> T25d                                   (finishAll on real navigations, replay end state)
        T25d + T11c -> T25e                                         (overlay close fades on the app's own Back, first-visit deflake)
Wave 5  T38 T39 T41 T42 T43 T45 ; T38 + T37 -> T41                 (pages, video)
        T39 + T36 -> T39a                                           (rebuild replay, clipboard adapter)
        T36 + T39a + T47 -> T36a                                    (card warm-up after the replay)
        T35 + T36a -> T35b                                          (share cards drawn without a long frame)
        T35b -> T35c                                                (layered card pixel test deterministic on WebKit)
Wave 6  T18a -> T18 -> {T44a, T44b, T44c, T44d} ; T47 last         (art polish, launch)
        T47 -> T21b                                                 (mobile Performance on /s/ and /build)
M2      T48 -> {T49, T50} -> {T51, T52}
```

## Task index

| ID | Title | Wave | Lane | Depends on | Jira |
|---|---|---|---|---|---|
| T01 | Repo scaffold and agent config | 0 | infra | none | [SUMMIT-451](https://ryan-kolean.atlassian.net/browse/SUMMIT-451) |
| T02 | CI and Claude workflows | 0 | infra | T01 | [SUMMIT-452](https://ryan-kolean.atlassian.net/browse/SUMMIT-452) |
| T03 | Cloudflare provisioning, secrets, deploy workflows | 0 | infra | T01, T02 | [SUMMIT-453](https://ryan-kolean.atlassian.net/browse/SUMMIT-453) |
| T04 | Branch protection and repo settings | 0 | infra | T02, T03 | [SUMMIT-454](https://ryan-kolean.atlassian.net/browse/SUMMIT-454) |
| T05 | Contract C1: domain types and constants | 1 | contracts | T01 | [SUMMIT-455](https://ryan-kolean.atlassian.net/browse/SUMMIT-455) |
| T06 | Contract C2: catalog freeze and registry | 1 | contracts | T05 | [SUMMIT-456](https://ryan-kolean.atlassian.net/browse/SUMMIT-456) |
| T07 | Contract C3: codec and rules (types, vectors, tests) | 1 | contracts | T06 | [SUMMIT-457](https://ryan-kolean.atlassian.net/browse/SUMMIT-457) |
| T08 | Contract C4: derivation signatures and golden tests | 1 | contracts | T06 | [SUMMIT-458](https://ryan-kolean.atlassian.net/browse/SUMMIT-458) |
| T09 | Contract C5: bowl state | 1 | contracts | T05 | [SUMMIT-459](https://ryan-kolean.atlassian.net/browse/SUMMIT-459) |
| T10 | Contracts C6 and C7: art manifest, placement, motion | 1 | contracts | T05 | [SUMMIT-460](https://ryan-kolean.atlassian.net/browse/SUMMIT-460) |
| T11 | Contracts C8, C9, C12: tokens, UI props, fixtures | 1 | contracts | T05, T09 | [SUMMIT-461](https://ryan-kolean.atlassian.net/browse/SUMMIT-461) |
| T12 | Contracts C10 and C11: platform, API, env, migrations | 1 | contracts | T05, T07 | [SUMMIT-462](https://ryan-kolean.atlassian.net/browse/SUMMIT-462) |
| T13 | Codec and rules implementation | 2 | lib | T07 | [SUMMIT-463](https://ryan-kolean.atlassian.net/browse/SUMMIT-463) |
| T14 | Grams, fractions, macros, grocery | 2 | lib | T08 | [SUMMIT-464](https://ryan-kolean.atlassian.net/browse/SUMMIT-464) |
| T15 | Sauce matcher, color mix, sauce style | 2 | lib | T08 | [SUMMIT-465](https://ryan-kolean.atlassian.net/browse/SUMMIT-465) |
| T16 | Diet, allergens, filters, rng, names, surprise, derive | 2 | lib | T08, T13 | [SUMMIT-466](https://ryan-kolean.atlassian.net/browse/SUMMIT-466) |
| T17 | Bowl store, storage wrapper, session mirror | 2 | state | T09, T12, T13 | [SUMMIT-467](https://ryan-kolean.atlassian.net/browse/SUMMIT-467) |
| T18a | Fixtures honor `flags.art` (prep for real kits) | 6 | art | T30a to T30d, T38 | [SUMMIT-524](https://ryan-kolean.atlassian.net/browse/SUMMIT-524) |
| T18 | Art pipeline (generate, cut out, normalize) on 3 ingredients | 6 | art | T18a, D-ImageGen | [SUMMIT-468](https://ryan-kolean.atlassian.net/browse/SUMMIT-468) |
| T19 | Art and motion spike on emulated phones (throwaway + findings) | 2 | motion | T10 | [SUMMIT-469](https://ryan-kolean.atlassian.net/browse/SUMMIT-469) |
| T20 | Video export spike (throwaway + findings) | 2 | share | T10 | [SUMMIT-470](https://ryan-kolean.atlassian.net/browse/SUMMIT-470) |
| T46 | Visual, a11y and Lighthouse harness | 2 | quality | T11 | [SUMMIT-471](https://ryan-kolean.atlassian.net/browse/SUMMIT-471) |
| T21a | Sheet, Popover, Scrim primitives and history adapter | 2 | ui-primitives | T11, T12, T17 | [SUMMIT-472](https://ryan-kolean.atlassian.net/browse/SUMMIT-472) |
| T21 | App shell, router, layout zones, step tabs | 3 | ui-shell | T11, T17 | [SUMMIT-473](https://ryan-kolean.atlassian.net/browse/SUMMIT-473) |
| T21b | Lift `/s/` and `/build` mobile Performance clear of 90 (T47 finding 2) | 6 | quality | T21, T22, T47 | [SUMMIT-540](https://ryan-kolean.atlassian.net/browse/SUMMIT-540) |
| T22 | Ingredient card, portion control, allergen tags, legend | 3 | ui-cards | T11, T16, T21a | [SUMMIT-474](https://ryan-kolean.atlassian.net/browse/SUMMIT-474) |
| T23 | Filter bar and filters sheet | 3 | ui-filters | T11, T16, T17, T21a | [SUMMIT-475](https://ryan-kolean.atlassian.net/browse/SUMMIT-475) |
| T24 | Bowl stage: layers, wedges, placement, sauce drawing, wedge popover | 3 | bowl | T10, T15, T16, T19, T21a, T22 | [SUMMIT-476](https://ryan-kolean.atlassian.net/browse/SUMMIT-476) |
| T25 | Motion entrances, registry, replay | 3 | motion | T24 | [SUMMIT-477](https://ryan-kolean.atlassian.net/browse/SUMMIT-477) |
| T25b | No end-state flash before a pick's entrance | 3 | motion | T24, T25 | [SUMMIT-520](https://ryan-kolean.atlassian.net/browse/SUMMIT-520) |
| T25c | Make the no-flash entrance unit test deterministic | 3 | motion | T25b | [SUMMIT-525](https://ryan-kolean.atlassian.net/browse/SUMMIT-525) |
| T25d | No `finishAll()` on a no-op step replace; replay end state matches the static bowl | 4 | motion | T25b, T39a, T45 | [SUMMIT-537](https://ryan-kolean.atlassian.net/browse/SUMMIT-537) |
| T25e | Overlay close fades animate again (no `finishAll()` on the app's own overlay Back); deflake the first-visit wiggle e2e | 4 | motion | T25d, T11c | [SUMMIT-538](https://ryan-kolean.atlassian.net/browse/SUMMIT-538) |
| T26 | Protein meter | 3 | ui-meter | T11, T14 | [SUMMIT-478](https://ryan-kolean.atlassian.net/browse/SUMMIT-478) |
| T27 | Sauce station | 3 | ui-sauce | T11, T15, T16, T21a | [SUMMIT-479](https://ryan-kolean.atlassian.net/browse/SUMMIT-479) |
| T28 | Reveal, macro panel, grocery list, servings | 3 | ui-reveal | T11, T14, T16 | [SUMMIT-480](https://ryan-kolean.atlassian.net/browse/SUMMIT-480) |
| T29 | Toasts, limit feedback, system states | 3 | ui-feedback | T11 | [SUMMIT-481](https://ryan-kolean.atlassian.net/browse/SUMMIT-481) |
| T40 | Sound and haptics engine | 3 | audio | T12 | [SUMMIT-482](https://ryan-kolean.atlassian.net/browse/SUMMIT-482) |
| T44a | Art kits: bases | 6 | art | T18, D-ImageGen | [SUMMIT-483](https://ryan-kolean.atlassian.net/browse/SUMMIT-483) |
| T44b | Art kits: proteins | 6 | art | T18, D-ImageGen | [SUMMIT-484](https://ryan-kolean.atlassian.net/browse/SUMMIT-484) |
| T44c | Art kits: veggies | 6 | art | T18, D-ImageGen | [SUMMIT-485](https://ryan-kolean.atlassian.net/browse/SUMMIT-485) |
| T44d | Art kits: sauce components, bowl, linen, cup, bottle | 6 | art | T18, D-ImageGen | [SUMMIT-486](https://ryan-kolean.atlassian.net/browse/SUMMIT-486) |
| T30a | Build page core: zones, Reveal, `/s/` load, live region | 3 | builder | T21 to T29, T40 | [SUMMIT-487](https://ryan-kolean.atlassian.net/browse/SUMMIT-487) |
| T30b | Builder interactions: shortcuts, first visit, cross-highlight, Surprise me | 3 | builder | T30a | [SUMMIT-521](https://ryan-kolean.atlassian.net/browse/SUMMIT-521) |
| T30c | Builder fixtures move into the app, baselines | 3 | builder | T30b | [SUMMIT-522](https://ryan-kolean.atlassian.net/browse/SUMMIT-522) |
| T30d | Review Focus 1 and 4 e2e (rapid taps, filters edge) | 3 | builder | T30b, T25b | [SUMMIT-523](https://ryan-kolean.atlassian.net/browse/SUMMIT-523) |
| T30e | w18 and d01 render through the app; sauce sheet at 768 | 3 | builder | T30c | [SUMMIT-526](https://ryan-kolean.atlassian.net/browse/SUMMIT-526) |
| T30f | Empty state on the sauce step, Review Focus 4 wording, deterministic build unit tests | 3 | builder | T30d | [SUMMIT-527](https://ryan-kolean.atlassian.net/browse/SUMMIT-527) |
| T30g | Deterministic shortcuts, filters-edge and sauce pane e2e; T30c and T30e leftovers | 3 | builder | T30e | [SUMMIT-528](https://ryan-kolean.atlassian.net/browse/SUMMIT-528) |
| T30i | Deflake "Back from the Reveal returns to the builder" e2e | 3 | quality | T30g | [SUMMIT-544](https://ryan-kolean.atlassian.net/browse/SUMMIT-544) |
| T31 | Worker core: router, assets, headers, health, cron, image store | 4 | worker | T03, T12, T13 | [SUMMIT-488](https://ryan-kolean.atlassian.net/browse/SUMMIT-488) |
| T32 | `/s/` share meta (HTMLRewriter) | 4 | worker-meta | T31, T16 | [SUMMIT-489](https://ryan-kolean.atlassian.net/browse/SUMMIT-489) |
| T33 | Image cache API, Turnstile, limits, quota | 4 | worker-img | T31 | [SUMMIT-490](https://ryan-kolean.atlassian.net/browse/SUMMIT-490) |
| T34 | Events, stats, client analytics | 4 | worker-events | T31 | [SUMMIT-491](https://ryan-kolean.atlassian.net/browse/SUMMIT-491) |
| T35 | Export render | 4 | share | T25 | [SUMMIT-492](https://ryan-kolean.atlassian.net/browse/SUMMIT-492) |
| T35a | Export-render e2e against the app-harness w18 | 4 | share | T35, T30e | [SUMMIT-530](https://ryan-kolean.atlassian.net/browse/SUMMIT-530) |
| T11a | Fixture ready flag waits for the lazy page to mount | 4 | quality | T11, T35a | [SUMMIT-531](https://ryan-kolean.atlassian.net/browse/SUMMIT-531) |
| T11b | Popover fade in the motion registry; fixture ready reset; harness networkidle | 4 | quality | T11a | [SUMMIT-534](https://ryan-kolean.atlassian.net/browse/SUMMIT-534) |
| T11c | Popover close and Scrim fades in the motion registry; fixture App keyed by id; rapid-taps deflake | 4 | quality | T11b, T18a | [SUMMIT-536](https://ryan-kolean.atlassian.net/browse/SUMMIT-536) |
| T36 | Image cards, share actions, preview upload | 4 | share | T35, T33, T30c, T30d, T21a | [SUMMIT-493](https://ryan-kolean.atlassian.net/browse/SUMMIT-493) |
| T37 | Build-time renders, storage seeding | 4 | scripts | T35, T31 | [SUMMIT-494](https://ryan-kolean.atlassian.net/browse/SUMMIT-494) |
| T40a | Silence all sound in tests and dev | 4 | quality | T40 | [SUMMIT-532](https://ryan-kolean.atlassian.net/browse/SUMMIT-532) |
| T01a | Stop the dev worker reload loop | 4 | quality | T01, T03, T10 | [SUMMIT-533](https://ryan-kolean.atlassian.net/browse/SUMMIT-533) |
| T38 | Landing and hero self-build | 5 | pages | T30a to T30d | [SUMMIT-495](https://ryan-kolean.atlassian.net/browse/SUMMIT-495) |
| T39 | My bowls, install card, web manifest | 5 | pages | T30a to T30d | [SUMMIT-496](https://ryan-kolean.atlassian.net/browse/SUMMIT-496) |
| T39a | Rebuild from My bowls replays the bowl; clipboard through the platform adapter | 5 | pages | T39, T36 | [SUMMIT-529](https://ryan-kolean.atlassian.net/browse/SUMMIT-529) |
| T36a | Card warm-up and preview upload start after the replay, not mid-replay | 5 | share | T36, T39a, T47 | [SUMMIT-539](https://ryan-kolean.atlassian.net/browse/SUMMIT-539) |
| T35b | Share cards drawn without a long main-thread frame (Jira summary says T35a; that id is SUMMIT-530's) | 5 | share | T35, T36a | [SUMMIT-542](https://ryan-kolean.atlassian.net/browse/SUMMIT-542) |
| T35c | Layered card pixel test deterministic on WebKit | 5 | share | T35b | [SUMMIT-543](https://ryan-kolean.atlassian.net/browse/SUMMIT-543) |
| T41 | Archetype pages and sitemap | 5 | pages | T37, T38, T30a to T30d | [SUMMIT-497](https://ryan-kolean.atlassian.net/browse/SUMMIT-497) |
| T41a | Keep preview deploys out of search indexes | 5 | pages | T41 | [SUMMIT-535](https://ryan-kolean.atlassian.net/browse/SUMMIT-535) |
| T42 | About page and removal issue template | 5 | pages | T21 | [SUMMIT-498](https://ryan-kolean.atlassian.net/browse/SUMMIT-498) |
| T43 | Site-health workflow and usage alerts | 5 | ops | T31 | [SUMMIT-499](https://ryan-kolean.atlassian.net/browse/SUMMIT-499) |
| T45 | Video export | 5 | share | T20, T35, T36 | [SUMMIT-500](https://ryan-kolean.atlassian.net/browse/SUMMIT-500) |
| T47 | M1 launch pass: device perf, Lighthouse, README | 6 | quality | all M1 | [SUMMIT-501](https://ryan-kolean.atlassian.net/browse/SUMMIT-501) |
| T48 | M2 schema and publish API | M2 | m2-api | T47 | [SUMMIT-502](https://ryan-kolean.atlassian.net/browse/SUMMIT-502) |
| T49 | Ratings API and Bayesian score | M2 | m2-api | T48 | [SUMMIT-503](https://ryan-kolean.atlassian.net/browse/SUMMIT-503) |
| T50 | Feed and leaderboard API | M2 | m2-api | T48 | [SUMMIT-504](https://ryan-kolean.atlassian.net/browse/SUMMIT-504) |
| T51 | `/b/` page, spoons, publish button | M2 | m2-ui | T49 | [SUMMIT-505](https://ryan-kolean.atlassian.net/browse/SUMMIT-505) |
| T52 | Feed UI and leaderboards | M2 | m2-ui | T50 | [SUMMIT-506](https://ryan-kolean.atlassian.net/browse/SUMMIT-506) |


`D-ImageGen` is the owner's open decision on the image generator ([open-decisions.md](../../factory/open-decisions.md)).

---

## Wave 0: Infra (serial)

### T01: Repo scaffold and agent config
**Owns:**
- `package.json`, `package-lock.json`, `.nvmrc`, `tsconfig*.json`
- `vite.config.ts`, `vitest.config.ts`, `vitest.workers.config.ts`, `playwright.config.ts`
- `eslint.config.js`, `.prettierrc`, `src/main.tsx`, `src/App.tsx` (placeholder, then passes to T21)
- `index.html`, with the default OG tags (`og:title`, `og:description`, `og:image`), `meta[name=robots]` (default `index`) and `<link rel="manifest">`, so T32 never edits it (T39 later adds the install tags within its edit scope)
- `scripts/postbuild.d/` (an empty folder that `build` runs in order)
- `worker/index.ts` (health stub), `wrangler.jsonc` (no resource ids yet)
- `scripts/check-size.mjs`, `scripts/art/build-manifest.mjs` (stub, passes to T10), `.dev.vars.example`, `.worktreeinclude`, `.gitignore` (adds the generated `src/art/{manifest.ts,credits.json,version.ts}`)
- `.claude/settings.json`, `.claude/rules/*.md`, `.claude/skills/*`, `.claude/agents/*`
- `REVIEW.md` (`AGENTS.md` and `CLAUDE.md` already exist on `main`)

**Produces:** the npm scripts `dev`, `build`, `verify`, `test`, `test:contract`, `test:worker`, `test:e2e`, `test:visual`, `test:visual:update`, `lint`, `typecheck`, `art:manifest` and `size`.

**Done when:**
- [ ] `npm ci && npm run verify` passes on a clean clone.
- [ ] `npx wrangler dev` serves the placeholder app at `/` and `{"ok":true}` at `/api/health`.
- [ ] The ESLint boundary rule fails a test fixture that imports `react` from `src/lib`.
- [ ] `.claude/settings.json` denies reading `.dev.vars` and `.env*`.

**Steps:** [docs/factory/scaffold.md](../../factory/scaffold.md).

### T02: CI and Claude workflows
**Owns:** `.github/workflows/ci.yml`, `claude.yml`, `claude-review.yml`, `contract-guard.yml`, `.github/dependabot.yml`, `.github/pull_request_template.md`, `.github/CODEOWNERS`, `.github/labels.yml`.

**Consumes:** T01's npm scripts.

**Done when:**
- [ ] A test PR runs all `ci.yml` jobs green.
- [ ] `@claude` in a PR comment gets a reply.
- [ ] The review workflow posts on a PR.
- [ ] A PR that edits `tests/contract/**` without the label fails `contract-guard`.

**Design:** [docs/factory/ci.md](../../factory/ci.md).

### T03: Cloudflare provisioning, secrets, deploy workflows
**Owns:** the `wrangler.jsonc` resource ids and environments, `.github/workflows/deploy.yml`, `preview.yml`, `docs/factory/runbook-secrets.md`.

**Done when:**
- [ ] Every resource in [cloudflare.md](../../factory/cloudflare.md) exists.
- [ ] Every 1Password item exists.
- [ ] GitHub secrets and variables are set by `op` pipe.
- [ ] A PR gets a working preview URL comment.
- [ ] Merge to `main` deploys production in this order: build, migrate, deploy, `npm run seed --if-present`, then health.
- [ ] `/api/health` on production reports `turnstile: "production"`.
- [ ] The account shows no payment method and the Workers Free plan.

### T04: Branch protection and repo settings
**Owns:** repo settings (no files) and `docs/factory/repo-settings.md`.

**Done when** these settings are applied and recorded with `gh api` output:
- [ ] `main` requires PRs, the CI checks `verify`, `e2e`, `visual`, `contract-guard` and `preview`, linear history and conversation resolution.
- [ ] Squash merge only, with auto-delete of branches.
- [ ] Secret scanning with push protection is on.
- [ ] Private vulnerability reporting is on.
- [ ] Dependabot alerts are on.

## Wave 1: Contracts (see [contracts.md](../../factory/contracts.md) for every signature)

Each contract task ships:
- the types and signatures;
- JSON fixtures;
- `tests/contract/*` tests: passing for data and constants, `it.fails` for logic not yet implemented;
- CODEOWNERS coverage.

None of them implement logic beyond trivial lookups.

Stub hand-off rule: when a task creates a stub or placeholder file that a later task implements, ownership of that file passes to the implementing task, and the creator never touches it again. Stubs are safe fakes, not throws (see [contracts.md](../../factory/contracts.md#stubs-and-hand-off)). Hand-offs:

| File(s) | Created by | Passes to |
|---|---|---|
| `src/App.tsx` | T01 | T21 |
| `worker/index.ts` | T01 | T31 |
| `wrangler.jsonc` | T01 | T03 (ids, environments, cron entry) |
| `scripts/art/build-manifest.mjs` | T01 | T10 |
| `src/lib/{codec,rules}.ts` | T07 | T13 |
| `src/lib/{grams,fractions,macros,grocery,live}.ts` | T08 | T14 |
| `src/lib/score.ts` | T08 | T49 |
| `src/lib/{matcher,colormix}.ts` | T08 | T15 |
| `src/lib/{diet,filters,rng,name,surprise,derive}.ts` | T08 | T16 |
| `src/state/{reducer,selectors,store.tsx,filters,ui,myBowls}.ts(x)` | T09 | T17 |
| `src/art/placement.ts` | T10 | T24 |
| `src/motion/registry.ts` | T10 | T25 |
| `src/platform/storage.ts` | T12 | T17 |
| `src/platform/history.ts` | T12 | T21a |
| `src/platform/{share,download}.ts` | T12 | T36 |
| `src/platform/{audio,haptics}.ts` | T12 | T40 |
| `src/platform/analytics.ts` | T12 | T34 |
| `src/pages/*.tsx` | T21 | the page task in the route table (C9) |
| `src/share/video/index.ts` | T36 | T45 |
| `src/share/index.ts`, `src/components/ShareSheet/` | T11 | T36 |
| `worker/m2/*.ts` | T31 | T48 to T51 |
| `worker/{limits,quota,turnstile}.ts` | T31 | T33 |
| `public/manifest.webmanifest` | T01 | T39 |
| `src/components/Shell/stubs.tsx` (the Build stub only) | T21 | T30a deletes it |
| `src/pages/Build.tsx` | T30a | T30b, then T30d, T36, T45, T51 within their edit scopes ([Ownership rules](#ownership-rules), rule 2) |

`src/platform/web.ts` (T12) only wires the adapters together and does not change after Wave 1.

Edit scopes after merge (Ownership rules, rule 2) are recorded on the receiving task's row, not here. This table lists only stubs that a later task fills in whole.

| Task | Owns | Done when |
|---|---|---|
| T05 | `src/contracts/domain.ts`, `constants.ts`, `tests/contract/constants.test.ts` | every C1 constant equals the spec value; the snapshot is committed |
| T06 | `src/data/{registry,ingredients,sauces,presets,archetypes,sources,index}.ts`, `tests/contract/{catalog,catalog-spec}.test.ts`, `registry.lock.json` | every C2 invariant passes; counts are 8/17/14/39/20/12; ids match the placeholder file names; `catalog-spec.test.ts` parses the spec tables and matches every tag; `sources.ts` covers every id |
| T07 | `src/lib/{codec,rules}.ts` (stubs), `tests/contract/{codec,rules}.test.ts`, `codec-vectors.json`, `registry.retired.json` | the vectors cover every `DecodeError` and the 12 archetypes; the suite fails only through `it.fails` |
| T08 | `src/lib/{grams,fractions,macros,matcher,colormix,diet,filters,rng,name,grocery,surprise,derive,live,score}.ts` (stubs), `scripts/contract/golden.mjs` and the generated `tests/contract/golden-archetypes.json` (names left empty), `tests/contract/*.test.ts` | each function has at least 3 spec-derived cases (including the spec's `[113, 75]` example) |
| T09 | `src/state/types.ts`; stubs `src/state/{reducer,selectors,store.tsx,filters,ui,myBowls}`; `tests/contract/reducer.test.ts` | a test for every action and every limit rejection; the stubs render under `BowlProvider` without throwing |
| T10 | `src/art/{types,placement}.ts`, `src/art/kit.schema.json`, `scripts/art/build-manifest.mjs` (writes the gitignored `manifest.ts`, `credits.json` and `version.ts`), `src/motion/{types,registry}.ts`, `tests/contract/{art,motion}.test.ts` | the manifest builds from a clean clone with placeholders for all 39 ingredients, 39 components and the shared ids; a test touches a temporary kit file and sees `ART_VERSION` change |
| T11 | `src/styles/tokens.{css,ts}`, `src/contracts/ui.ts`, `src/dev/fixtures/*.ts` (Wave 1 screens), `src/dev/{FixtureRoute,PrimitivesHarness}.tsx`, `src/dev/routes.ts`, stubs `src/share/index.ts` and `src/components/ShareSheet/` (pass to T36), `tests/contract/fixtures.test.ts`; may extend `tests/contract/helpers.ts` (created before Wave 1 by the factory PR so T07 to T10 can gate stub tests with `contractIt`) | fixture files exist for the Wave 1 screens; `/dev/fixture/w02` renders the placeholder shell through `App(props)`; the fixture route is absent from the prod `dist/` |
| T12 | `src/platform/{types,web,index}.ts`, stubs `src/platform/{storage,share,download,audio,haptics,history,analytics}.ts`, `src/contracts/api.ts`, `worker/env.ts`, `worker/store/types.ts`, `migrations/0001_m1.sql`, `migrations-images/0001_images.sql`, `tests/contract/{platform,api}.test.ts`, `tests/worker/migrations.test.ts` | the migrations apply to local D1; a typed route map in `api.test.ts` covers every route in C11 and `tsc` passes |

## Wave 2: Logic, spikes, harness

| Task | Owns | Consumes | Done when |
|---|---|---|---|
| T13 | `src/lib/{codec,rules}.ts` bodies | C1 to C3 | every codec and rules contract test passes (`it.fails` flipped to `it`); 10k-case property round trip in `tests/unit/codec.prop.test.ts` |
| T14 | `src/lib/{grams,fractions,macros,grocery}.ts` bodies | C4 | contract tests pass |
| T15 | `src/lib/{matcher,colormix}.ts` bodies | C4 | contract tests pass; every one of the 20 presets matches itself, and itself plus one extra |
| T16 | `src/lib/{diet,filters,rng,name,surprise,derive}.ts` bodies, `src/data/names.ts`, adds the names to `golden-archetypes.json` (`contract-change` label) | C4, T13 | contract tests pass; names are reviewed for offensive combinations (list attached to the PR); Review Focus 4 test |
| T17 | `src/state/{reducer,selectors,store.tsx,filters,ui,myBowls}`, `src/platform/storage.ts` | C5, C10, T13 | contract tests pass; Review Focus 2 unit test; a unit test seeds `sbc:v1:draft` and the store restores the bowl |
| T19 | `docs/spikes/motion.md` (device profile, numbers, trace paths), `spikes/motion/*` (deleted after the findings merge) | C6, C7 (placeholder art) | on Playwright's emulated `Pixel 7` (Chromium, 4x CPU throttle) and `iPhone 13` (WebKit) profiles: decode time, memory, Flip on 6 wedges, goo cost and node count recorded; the caps confirmed or adjusted (a contract-change PR if so). The owner's Pixel and iPhone are an optional smoke check, never a gate |
| T20 | `docs/spikes/video.md` (profile, timings, playback proof per app), `spikes/video/*` | C7 | 180 frames encode in 10 s or less under the emulated `iPhone 13` WebKit profile with 4x CPU throttle (or the fallback is chosen); the file passes an `ffprobe` check for the Instagram and TikTok upload specs (H.264, yuv420p, 1080x1920, 30 fps) |
| T21a | `src/components/{Sheet,Popover,Scrim}/`, `src/platform/history.ts` | C9, C10, T17 | focus trap and return; drag past 30% or flick closes; scrim, Esc and swipe call `history.pop()`; Back closes the top overlay first; fixture `primitives-sheet` with `harness: "primitives"` |
| T46 | `tests/visual/*`, `lighthouserc.json`, `tests/a11y/*`, `scripts/visual/*` | C9 | the harness from [visual-checks.md](../../factory/visual-checks.md) runs in CI; baselines exist for the fixtures that already render |

## Wave 3: UI (parallel lanes; each task adds its fixture baselines and a11y checks)

| Task | Owns | Done when (plus visual baselines for the listed fixtures) |
|---|---|---|
| T21 | `src/App.tsx`, `src/router.ts`, `src/components/{Shell,StepTabs,Header}/` | the zones match F01 to F03 at 375x812, 375x667, 430x932, 768 and 1280; history rules per spec; tablist keyboard; fixtures f01 to f03, t01 |
| T22 | `src/components/{IngredientCard,PortionControl,AllergenTags,Legend}/` | card states per W19; reserved portion row (height unchanged on select); radio arrow keys; legend sheet and popover; fixtures w02, w03, w12, w19 |
| T23 | `src/components/{FilterBar,FiltersSheet}/` | filters persist; empty-step state; the allergen-row conflict warning (the wedge badge is T24); fixtures w04, w05-filtered |
| T24 | `src/components/Bowl/`, `src/art/{placement.ts body,sauce.tsx,layers.tsx}` | the layer ids from C6; Light / Regular / Extra tell apart in w18 and f04; at most 150 nodes at the worst case; popover per W18 |
| T25 | `src/motion/{entrances/*,registry.ts body,replay.ts,steam.ts,gsap.ts,goo.ts,navigation.ts,reduced.ts}`. Edit scope (T24 merged): `src/components/Bowl/useBowlMotion.ts` (one `useGSAP` call that starts the steam loop), `tests/unit/bowl.test.tsx` (the exit test waits on `finishAll()` for the leaving copy) | each form's entrance per W22; rapid-tap rule; reduced-motion fades; replay at 4 s or less; the steam idle loop (off under reduced motion); `finishAll()` on navigation |
| T25b | `src/components/Bowl/{useBowlMotion.ts,Bowl.tsx,Bowl.module.css}` (the decode wait and a pending-entrance mark on new layers only), `src/motion/entrances/**`, `src/motion/registry.ts`, new `tests/unit/bowl-entrance-hidden.test.tsx` and `tests/e2e/bowl-no-flash.spec.ts`. Edit scope (after T25 merges): `tests/unit/{bowl.test.tsx,motion.test.ts}` (only expectations that assumed a new layer paints at its end state) | the bug: `enter()` in `useBowlMotion.ts` waits up to 300 ms in `decodeArt` before `ENTRANCES[form]` sets the from-state, so a new pick paints at its end state first. Fixed when: a newly added wedge or floor layer is hidden (opacity 0 or its pre-entrance transform) from its first paint until its entrance starts, while layers present on first render are never hidden; under reduced motion the layer is not held for the decode wait and shows (or starts its 150 ms fade) on its first frame; the mark clears on entrance start, `finishAll()` and exit, so no layer can stay invisible; failing tests first: a unit test (fake timers, a decode that never resolves) sees the new layer hidden before the wait ends, and an e2e test with a delayed image route samples every animation frame from the tap to the entrance start and finds no frame at full opacity |
| T25c | Edit scope (T25b merged): `tests/unit/bowl-entrance-hidden.test.tsx` (make it deterministic without weakening what it proves). `src/components/Bowl/useBowlMotion.ts` and `src/motion/registry.ts` only if the root cause is in app code (fix only) | the case "stays hidden for the whole decode wait, then hands over to its entrance" (flaked once in CI `verify` on PR 62) passes 50 runs in a row with `--sequence.shuffle --pool=forks`, and under parallel load; it still proves a new layer stays hidden through the whole decode wait and the entrance start state applies at its end; the PR names the root cause with evidence |
| T25d | new `tests/unit/navigation-finish.test.ts`, new `tests/e2e/replay-end-state.spec.ts`, new `docs/superpowers/plans/tasks/T25d-nav-finishall-replay-end.md`. Edit scopes (owners merged): this plan (the T25d rows only; plan owner, the coordinator, decided the work in SUMMIT-537); `src/motion/navigation.ts` (T25 merged; `finishAll()` runs on a real navigation only: a push, a traverse, or a replace that changes the URL or the recorded builder step, never the mount-time replace that only records the step BuilderLayout already shows); `src/components/Shell/BuilderLayout.tsx` (T21, T30a merged; only if the root cause cannot be fixed in `navigation.ts`: skip the mount-time `replaceStep` when nothing changes, nothing else); `src/pages/Build.tsx` (T30a, T39a merged; remove T39a's `holdReveal` prop, the `armed` layout effect and its `react-hooks/set-state-in-effect` disable only; T45's `VideoProgress` mount and T36's share wiring untouched); `src/motion/{replay.ts,goo.ts}` and `src/motion/entrances/**` (T25, T25b merged; the replay's end state, fixes only, each red first: a finished replay leaves every pick, pile, piece and sauce part where the reduced-motion render draws it); `tests/unit/{motion,bowl}.test.ts*` (T25 merged; only expectations that assumed the old end state, no assertion removed) | a failing unit test first shows a same-step replace runs `finishAll()` and a real step change, push or traverse still does; T39a's Reveal hold and lint disable removed from `src/pages/Build.tsx` with `tests/e2e/my-bowls-rebuild.spec.ts`, `rapid-taps.spec.ts`, `reveal.spec.ts` and the `/s/` specs green unedited; a failing e2e first compares every part's box after a finished replay (tap-to-finish, `finishAll()` on navigation, and the natural end) with the reduced-motion render of the same bowl, then passes in chromium and webkit; the PR names each root cause with evidence; verify, e2e and visual green with no baseline change |
| T25e | new `docs/superpowers/plans/tasks/T25e-overlay-back-fades.md`, new `tests/unit/overlay-back-motion.test.ts`, new `tests/e2e/overlay-close-fade.spec.ts`. Edit scopes (owners merged): this plan (the T25e wave, index and Owns rows only; plan owner, the coordinator, decided the work in SUMMIT-538); `src/motion/navigation.ts` (T25, T25d merged; skip `finishAll()` for the traverse the app's own overlay close causes with `history.back()`, while a user Back or Forward, a push and a real replace still finish motion); `src/platform/history.ts` (T12, T21a merged; mark its own `history.back()` so `navigation.ts` can tell it from a user Back, nothing else: the C10 `HistoryAdapter` shape, the stack and the `onPop` handling unchanged); `tests/e2e/first-visit.spec.ts` (T30b merged; deflake "wiggles the first card once" only: the fake clock is paused before load and moves only by `runFor` once the page has mounted; no assertion removed or loosened, no timeout raised); `tests/unit/bowl.test.tsx` (T24, T25 merged; the exit test calls `finishAll()` on the registry instance the freshly imported Bowl uses after `vi.resetModules()`, instead of the stale static import that only passed because the app's own overlay Back finished motion; no assertion changed). No `src/contracts/**` file, no Popover or Scrim file and no visual baseline is touched | a failing unit test first shows the app's own overlay Back runs `finishAll()` while a user Back still does, then passes; a failing e2e first finds the Popover close and Scrim fades partway through mid-fade after Esc and after a scrim tap, and a real browser Back still finishing them, on chromium and webkit with a fake clock installed before load; the first-visit wiggle flake has its root cause named in the PR and `tests/e2e/first-visit.spec.ts` passes `--repeat-each=20` on chromium and webkit under parallel load; `npm run verify`, `npm run test:e2e` and visual green with no baseline change |
| T26 | `src/components/ProteinMeter/` | `role="meter"` text; ticks at 20 / 30 / 40 g; count-up is `aria-hidden` |
| T27 | `src/components/{SauceStation,SauceChip,SauceSummary}/` | slot limits; preset fill; "Named it!"; dialog focus trap; fixtures w06, w17, d01 |
| T28 | `src/components/{Reveal,MacroPanel,GroceryList,ServingsStepper}/` | action grouping; shared-bowl variant; the 1280x800 two-pane fit; fixtures w07, w08, d02 |
| T29 | `src/components/{Toast,SystemStates,OfflineBanner}/` | one toast at a time; Undo stays 5 s; pauses on hover and focus; fixture w20 |
| T40 | `src/audio/*`, `src/platform/{audio,haptics}.ts` | audio starts after the first gesture; mute persists; ambient session where supported; licenses in credits |
| T30a | `src/pages/Build.tsx` (including `/s/:code` load and the invalid-code screen), new `src/pages/build/*` (page-local parts), `tests/e2e/build.spec.ts`. Edit scopes (T21, T11, T46 merged): `src/components/Shell/BuilderLayout.{tsx,module.css}` (a Reveal mode that hides tabs, step row and action bar and lets the content area leave the card-grid layout and `tabpanel` role, plus a desktop side-pane slot for the sauce station, and a `bowl` prop that may be a function of the zone state so the Bowl gets its C9 `zone`; zone ids unchanged); `src/components/Shell/stubs.{tsx,module.css}` (delete the Build stub only); `tests/visual/harness.ts` (apply a fixture's `scroll` to `[data-testid=grid]`, not the window, per the SUMMIT-487 note); `src/dev/fixtures/{f01,f02,f03,t01,w02}.ts` (`expect` and the header comment only); `tests/visual/__screenshots__/{f01,f02,f03,t01,w02}-*.png` (re-rendered: the real page replaces the stub); `src/components/ProteinMeter/ProteinMeter.tsx` and `tests/unit/protein-meter.test.tsx` (test ids only: every ProteinMeter id moves to the `protein-meter-*` prefix per the zone-id rule in `docs/factory/contracts.md`; T26 merged) | composes BuilderLayout with the Bowl (T24), ProteinMeter (T26), IngredientCards and the legend "?" (T22), FilterBar and FiltersSheet (T23), SaucePad plus SauceStation as a sheet on phones and the side pane at desktop (T27), and the Reveal (T28) with `art`, `onOpenLegend`, `onShareAction` and `onShare` opening the `ShareSheet` stub (T11, filled by T36); mounts `ToastHost`, `OfflineBanner` and the polite live region (`liveSummary`, 400 ms debounce); Save to My bowls wired to the store; `/s/:code` load and the "This bowl hit the floor" screen (fixture w10 is T30c's); keeps `data-testid="page-build"` and every zone id, so T21's tests pass unedited; the full build flow e2e; the f02 baseline shows the collapsed 112 px bowl zone |
| T30b | new `src/pages/build/{useShortcuts.ts,ShortcutList.tsx,FirstVisit.tsx,useCrossHighlight.ts,useSurprise.ts}` (and co-located CSS modules), new `tests/e2e/{shortcuts,first-visit}.spec.ts`. Edit scopes (T30a, T22 merged): `src/pages/Build.tsx` (wire these hooks, the shortcut list and the prompt only); `src/pages/build/CardGrid.tsx` (`highlight` and `onHover` props passed through to each IngredientCard only); `src/components/IngredientCard/IngredientCard.{tsx,module.css}` (a `highlighted` component prop beside `tabIndex`, outside the C9 contract, that sets `data-highlight` on the card and its outline style only); `src/dev/fixtures/w02.ts` (`expect.visible` adds `first-visit-prompt`, and the header comment only); `tests/visual/__screenshots__/w02-375.png` (re-rendered: the first-visit prompt appears in the bowl zone) | keyboard shortcuts 1 to 4, N, R, Esc, M and ? (off-switch, ignored while typing); first-visit prompt and 4 s wiggle; card and wedge hover cross-highlight (IngredientCard `onHover`, Bowl `highlight` and `onHover`); Surprise me with Undo |
| T30c | new `src/dev/fixtures/{w05,w10,w14,w20,d04}.ts` and their baselines. Edit scopes (owners merged): `src/dev/fixtures/{w03,w04,w06,w12,w17,w18,d01}.ts` (set `harness: "app"` and update `expect` and the header comment only); `tests/visual/__screenshots__/{w02,w03,w04,w06,w12,w17,w18,d01}-*.png` (re-rendered, every changed image explained in the PR body); `tests/e2e/{cards,filters,sauce-station,bowl,primitives-gallery}.spec.ts` (selectors and fixture ids only, never a weaker assertion); `tests/visual/checks.{ts,spec.ts}` (T46 merged; two false positives that builder fixtures in the app hit, nothing else: `checkActionBar` skips its "covered" check while a modal sheet or popover is open, and `checkGridColumns` counts ingredient cards only, so the Sauce step's single pad is not read as a 1-column grid; each fix with a case in the spec); `tests/unit/filters-fixtures.test.tsx` (T23 merged; the w04 case waits for the lazy Build page before its checks, and the header comment; no assertion changes) | fixtures w02 to w06, w10, w12, w14, w17, w20 (T29's missing system-states fixture) and d04 render through the app and match (w18 and d01 moved to T30e, which renders them through the app); the gallery-only fixtures (w02-cards, w05-filtered, w12-desktop, w17-empty, w18-filtered, f04, primitives) stay as they are |
| T30d | new `tests/e2e/{rapid-taps,filters-edge}.spec.ts`. Edit scopes, fixes only, each starting from a failing e2e (T30b and T25b merged): `src/pages/Build.tsx`, `src/motion/registry.ts`, `src/components/Bowl/{useBowlMotion,useLeaving}.ts` | Review Focus 1; Review Focus 4 e2e (`tests/e2e/filters-edge.spec.ts`, moved here from T23 because it needs the page) |
| T30e | new `tests/unit/bowl-seeded-popover.test.tsx`, `docs/superpowers/plans/tasks/T30e-w18-d01-fixtures.md`. Edit scopes (owners merged): `src/components/Bowl/Bowl.tsx` (T24, T25b merged; the uncontrolled selection's fallback only: while the `popover` overlay is open with no part chosen, as when a fixture seeds it, the Bowl opens it on its first wedge (else its base); no C9 change, no new prop); `src/dev/fixtures/{w18,d01}.ts` (T24, T27 merged; `harness: "app"`, d01's `overlay: "sauce"`, `expect` and the header comment only); `tests/visual/__screenshots__/{w18-375,d01-1280}.png` (re-rendered through the app, every changed image explained in the PR body); `tests/e2e/sauce-station.spec.ts` (T27, T30c merged; per-width rows: w06 asserts the sheet (`sheet-sauce`, dialog role, focus trap) at 375 and 768 and the station at 1280, d01's rows move to 1280 where the pane applies; no assertion removed; the outdated header and "gallery" comments) | w18 and d01 render with `harness: "app"` and match their baselines; `sauce-station.spec.ts` asserts the sheet at 375 and 768 and the pane at 1280, with every earlier assertion kept at the width where it applies; `bowl.spec.ts` and `bowl-no-flash.spec.ts` pass unedited on the app's w18; verify, e2e and visual green. Note (SUMMIT-528, coordinator decision on the owner's standing direction): at 1280 x 800 the desktop sauce pane (d01) scrolls to its Sweet and Aromatics rows. Accepted as is: the spec wins over the D01 wireframe, every row is reachable, and no layout change is planned |
| T30f | new `tests/unit/build-sauce-empty.test.tsx` (stub catalog) and `tests/unit/support/buildPage.ts` (loads the lazy Build page once). Edit scopes (owners merged): `docs/superpowers/plans/2026-12-02-slop-bowl-club-implementation.md` (Review Focus 4 text and the T30f rows only; plan owner, the coordinator, decided the wording in SUMMIT-527); `src/pages/Build.tsx` (T30a, T30d merged; the sauce step renders the existing `EmptyStep` with Clear in place of the SaucePad when the filters leave no sauce base and the bowl has no sauce, nothing else); `tests/unit/build-page.test.tsx` (T30a merged) and `tests/unit/build-interactions.test.tsx` (T30b merged): load the lazy Build page once before the tests and the header comment only, no assertion changes | Review Focus 4 text corrected; the sauce step shows "Nothing fits your filters" + Clear under a stub catalog, Clear brings the pad back, a bowl that already has a sauce keeps its pad (unit test red first); `build-page` and `build-interactions` pass 30 runs while 4 other vitest loops run in parallel, with the root cause named in the PR; verify, e2e and visual green |
| T30g | new `tests/e2e/support/cards.ts` (tap a grid card once the bowl zone has settled) and `docs/superpowers/plans/tasks/T30g-e2e-deflake.md`. Edit scopes (owners merged): `docs/superpowers/plans/2026-12-02-slop-bowl-club-implementation.md` (the T30c Done-when, the T30e decision note and the T30g rows only; plan owner, the coordinator, decided them in SUMMIT-528); `tests/e2e/filters-edge.spec.ts` (T30d merged; `pick` taps through the support helper, no assertion removed); `tests/e2e/shortcuts.spec.ts` (T30b merged; card taps go through the support helper plus an added `aria-pressed` check on tofu, no assertion removed); `tests/e2e/sauce-station.spec.ts` (T30e merged; the d01 tests wait for the pane and its seeded draft before acting and scroll the pane's rows with the DOM's `scrollIntoView`, plus an added `aria-pressed` check on the first heat chip and an added check that the d01 page has no vertical overflow, no assertion removed); `src/components/SauceStation/SauceStation.module.css` (T27 merged; `.station` gets `position: relative` so its visually hidden text stays inside the pane's scroll box instead of overflowing the page by 56 px at 1280 x 800, which let a scroll into view move the page; the fix only, red first in `sauce-station.spec.ts`); `src/components/Bowl/Bowl.harness.tsx` (T24 merged; drop the dead w18 path mapping and its initial popover key, and the header comment only); `src/components/SauceStation/SauceStation.harness.tsx` (T27 merged; drop the dead d01 path mapping and its pane branch, and the header comment only); `tests/unit/sauce-station.test.tsx` (T27 merged; delete only the harness case "d01 shows the desktop pane", whose path no longer reaches the harness; the pane stays covered by the "sauce station pane (D01)" cases and the d01 e2e). | `filters-edge.spec.ts:105`, `shortcuts.spec.ts:18` and the d01 tests in `sauce-station.spec.ts` pass `--repeat-each=20` on chromium and webkit while 3 other test loops run in parallel, each root cause named in the PR; the w18 and d01 harness mappings removed; T30c's Done-when points at T30e and T30e's row records the d01 pane decision; verify, e2e and visual green |
| T30i | new `docs/superpowers/plans/tasks/T30i-back-from-reveal.md`. Edit scopes (owners merged): this plan (the T30i wave, index and Owns rows only; plan owner, the coordinator, decided the work in SUMMIT-544); `tests/e2e/build.spec.ts` (T30a merged; deflake only: the `pick` helper taps cards through T30g's `tapCard` in `tests/e2e/support/cards.ts` and keeps its `aria-pressed` check; no assertion removed or loosened, no timeout raised, no sleep). No `src/**` file, no `tests/e2e/support/cards.ts`, no `.github/workflows/**` file and no visual baseline is touched | the root cause is named in the PR with trace evidence from CI runs 47472516115 and 47474716585 and a local reproduction on main; `build.spec.ts:68` passes `--repeat-each=30 --workers=4` on chromium and webkit under CPU load locally; CI e2e green; `npm run verify`, `npm run test:e2e` and visual green |

## Wave 4: Worker and sharing

| Task | Owns | Done when |
|---|---|---|
| T31 | `worker/{index,router,headers}.ts`, `worker/api/admin-img.ts` (seed route), `worker/store/d1.ts`, `worker/m2/*` (501 stubs), `public/_headers`, `worker/cron.ts` | the spec's CSP and headers on both route types; health; the cron cleans `limits`; Worker bundle under 3 MB |
| T32 | `worker/meta.ts`, `tests/worker/share-meta.test.ts` | the OG tags per spec; `noindex`; Review Focus 3; `/s/` CPU at 10 ms or less in `wrangler dev` profiling |
| T33 | `worker/api/img.ts`, `worker/{turnstile,limits,quota}.ts` | every guard in the spec's Upload guards section has a worker test; first write wins; archetype deny list |
| T34 | `worker/api/{events,stats}.ts`, `src/platform/analytics.ts`, `scripts/postbuild.d/30-beacon.mjs` | batch max 20, `sendBeacon` on `pagehide`, allowlist, quota drop order; Cloudflare Web Analytics beacon injected deferred when `VITE_CF_BEACON_TOKEN` is set, and allowed by the CSP |
| T35 | `src/art/export/*` (including the pure `renderBowlSvg` in `svg.ts`). Edit scope (T24 merged): `src/art/{layers.tsx,sauce.tsx}` (may move the pure geometry helpers, such as `wedgePath`, `floorPath`, the centroids, `drizzlePath` and `dollopPath`, into a new `src/art/geometry.ts` and re-export them; no output change, T24's tests pass unedited) | the export DOM matches the end state; `renderBowlSvg` runs in Node; data-URI photos; Blob rasterize at 2 s or less for 1080x1920 on desktop CI |
| T35a | new `docs/superpowers/plans/tasks/T35a-export-render-w18.md`. Edit scope (T35, T30e merged): `tests/e2e/export-render.spec.ts` (the live-w18 test only: wait for the app's lazy Build page to mount the bowl and its seeded popover before measuring, and the comments that describe it; the comparison stays a full `toEqual` of every layer's matrices and opacity, no assertion removed or loosened). `src/art/export/*` is not touched unless the live comparison shows a real divergence, which it does not | the export copy matches the live w18 bowl's end state in chromium and webkit (`--repeat-each=10`); `npm run verify` and `npm run test:e2e` green |
| T11a | new `docs/superpowers/plans/tasks/T11a-fixture-ready-after-mount.md`, new `tests/e2e/fixture-ready.spec.ts`, new unit tests under `tests/unit/`. Edit scope (T11 merged): `src/dev/FixtureRoute.tsx` (the ready flag only: for an app-harness fixture it turns true after the routed page's `page-<id>` root has mounted and committed, then `finishAll()` and fonts as before; the wrapper, its test ids and the primitives harness unchanged); `tests/unit/fixture-route.test.tsx` (the w02 test only: wait for the flag before asserting, since the lazy page now gates it; no assertion removed). No page file, no `src/contracts/**` and no visual baseline is touched | a test that reads the DOM synchronously when the flag flips on app-harness fixtures (w18, w11) finds the page root and the bowl, and fails on main; every visual baseline unchanged; `npm run verify`, `npm run test:e2e` and visual green; `tests/visual/harness.ts` needs no extra wait for lazy pages |
| T11b | new `docs/superpowers/plans/tasks/T11b-popover-registry-fixture-reset.md`, new unit tests under `tests/unit/`. Edit scopes (owners merged): `src/components/Popover/Popover.tsx` (T21a merged; the open fade runs as a timeline registered with the C7 registry through `play`, so `finishAll()` ends it; its duration, easing, start and end values, the close fade, placement and focus handling unchanged); `src/dev/FixtureRoute.tsx` (T11 and T11a merged; the ready flag only: it reads false as soon as the fixture id changes without a reload, and turns true again only once the new fixture settles; the wrapper, its test ids, the page-mount wait and the primitives harness unchanged); `tests/visual/harness.ts` (T46 merged; `openFixture` only: remove the `networkidle` wait and its comment if visual stays green with no baseline change, otherwise leave it and say why in the PR). No `src/contracts/**` file and no visual baseline is touched | a unit test that opens a Popover and calls `finishAll()` finds the panel at opacity 1 and scale 1, and fails on main; a unit test that switches a mounted FixtureRoute to another fixture id finds `data-fixture-ready` false right after the switch, and fails on main; the harness decision recorded with CI evidence; every visual baseline unchanged; `npm run verify`, `npm run test:e2e` and visual green |
| T11c | new `docs/superpowers/plans/tasks/T11c-fades-fixture-key-deflake.md`, new `tests/unit/overlay-fades-registry.test.tsx`, new `tests/unit/fixture-app-remount.test.tsx`. Edit scopes (owners merged): `docs/superpowers/plans/2026-12-02-slop-bowl-club-implementation.md` (the T11c index, wave and Owns rows only); `src/components/Popover/Popover.tsx` (T21a, T11b merged; the close fade runs as a timeline registered with the C7 registry through `play("popover-<id>", tl)`, so `finishAll()` ends it and the popover unmounts; its duration, easing and end value, the open fade, placement and focus handling unchanged); `src/components/Scrim/Scrim.tsx` (T21a merged; the fade in and out runs as a timeline registered through `play` under a per-instance key; duration, easing and values unchanged); `src/dev/FixtureRoute.tsx` (T11, T11a, T11b, T18a merged; the `<App>` key and its comment only: keyed by fixture id and art mode, so a new id without a reload mounts a fresh store; the ready flag, the page-mount wait, the art-mode logic, the wrapper and its test ids unchanged); `tests/e2e/rapid-taps.spec.ts` (T30d merged; deflake only: the fake clock advances only once the pile photos have loaded, the reference navigation waits for the page's fetches, and card taps go through the T30g `tapCard` helper in `tests/e2e/support/cards.ts`; no assertion removed or loosened, no timeout raised). No `src/contracts/**` file, no `src/motion/navigation.ts`, no BuilderLayout file and no visual baseline is touched | unit tests that call `finishAll()` find the closing popover unmounted and the scrim at opacity 1 after its fade in and 0 after its fade out, and fail on main; a unit test that switches a mounted FixtureRoute from w02 to w03 finds w03's step and pick, and fails on main; the rapid-taps legend and mid-replay flakes have their root causes named in the PR and `tests/e2e/rapid-taps.spec.ts` passes `--repeat-each=20` on chromium and webkit under parallel load; every visual baseline unchanged; `npm run verify`, `npm run test:e2e` and visual green |
| T36 | `src/share/*.ts` (not subfolders), `src/share/video/index.ts` stub (exports `exportVideo` and `canExportVideo`, which returns false until T45), `src/components/ShareSheet/`, `src/platform/{share,download}.ts` (stubs handed over by T12), new `tests/e2e/degraded.spec.ts`. Edit scopes (owners merged): `src/pages/Build.tsx` (wire `onShareAction`, the ShareSheet and `onSaveVideo` only); `src/art/layers.tsx` (only if Review Focus 5 needs it: the pile shows its kit's `dominant` color when its photo fails or has not decoded after 300 ms); `tests/unit/build-page.test.tsx` (T30a merged; the "opens the share sheet overlay" test only: it presses Share image, which opens the sheet where files cannot be shared, since Share link now shares or copies). New file (owner decision, SUMMIT-529): `src/platform/clipboard.ts`, the clipboard adapter with a fallback when the API is missing or denied; nothing calls `navigator.clipboard` directly | the share matrix per spec, including the "no Web Share" sheet of W20; upload flow (HEAD, render, Turnstile, PUT); Review Focus 5; fixture w09 |
| T37 | `scripts/render/*` (exports `renderOgImage` for T41), `scripts/seed.mjs` (via `PUT /api/admin/img/:key`), npm script `seed`, new `scripts/postbuild.d/15-og-default.mjs` (writes `dist/og-default.png`, which `index.html` already names and nothing produced) | 12 archetype previews, 8 fallbacks and OG images rendered in Node and seeded in the deploy job; `/og-default.png` serves a 1200x630 PNG |
| T40a | new `src/platform/silence.ts`, new `docs/superpowers/plans/tasks/T40a-silent-tests.md`. Edit scopes (owners merged): `src/platform/audio.ts` (T40 merged; the hard silence gate only: under automation or in a dev or fixtures build, `unlock()` creates no AudioContext and `play()` is a no-op; `muted()`, `setMuted()` and storage unchanged); `playwright.config.ts` (T01 merged; `--mute-audio` launch arg on every Chromium project and the comment that describes it; the sound-off storageState stays); `AGENTS.md` (T01 merged; one line in the Tests section: every test and dev run is silent); `tests/unit/audio-adapter.test.ts` (T40 merged; inject a non-silenced env so the playback cases still run, no assertion removed) | `createAudio` never creates an AudioContext and `play()` is a no-op when `navigator.webdriver === true` or in a dev build unless `VITE_SBC_SOUND=on`; production unchanged; `muted()` and the header toggle unchanged, so no visual baseline changes; every Chromium Playwright project launches with `--mute-audio`; unit tests cover webdriver, dev, dev with opt-in and production; e2e asserts no AudioContext is created after a gesture in Chromium and WebKit |
| T01a | new `docs/superpowers/plans/tasks/T01a-dev-reload-loop.md`, new `tests/unit/art-manifest-idempotent.test.ts`. Edit scopes (owners merged): `docs/superpowers/plans/2026-12-02-slop-bowl-club-implementation.md` (the T01a index and Owns rows only; plan owner, the coordinator, decided them in SUMMIT-533); `scripts/art/build-manifest.mjs` (T10 merged; step 4 only: write each generated file only when its content differs from what is on disk, so an unchanged run touches no file and no watcher fires; the manifest, credits and `ART_VERSION` content unchanged); `wrangler.jsonc` (T03 merged; only if the write guard alone does not stop the loop: `build.watch_dir` or the build comment, no binding, id or environment change) | with `npm run dev:worker` running on port 8792, touching one file under `src/` triggers exactly one custom build and no `src/art/*` change event (log tail in the PR); running `art:manifest` twice on unchanged inputs leaves the content and mtime of `src/art/{manifest.ts,credits.json,version.ts}` untouched, and a changed input still rewrites them (unit test, red first); verify and e2e green |

## Wave 5: Pages, video, launch

| Task | Owns | Done when |
|---|---|---|
| T38 | `src/pages/Landing.tsx`, new `src/pages/Landing.module.css` (the page's co-located styles), `src/components/Hero/` | the hero is not the LCP element; skip; reduced-motion finished bowl; links to the 12 archetype pages (`/bowls/<slug>`, from `ARCHETYPES`) and an About link in the footer, so T41 and T42 never edit the landing; keeps `data-testid="page-landing"`; fixtures w01, d03 |
| T39 | `src/pages/My.tsx`, `src/components/{MyBowls,InstallCard}/`, `public/manifest.webmanifest` (from T01: name, short_name "Slop Club", `start_url` `/?src=app`, 192, 512 and maskable icons), `public/icons/*`, new `public/sw.js` only if Chrome still needs one for the install prompt, new `src/install/*` (the saved `beforeinstallprompt`). Edit scopes (T01 merged): `index.html` (`<meta name="theme-color">` and `<link rel="apple-touch-icon">` only); `src/main.tsx` (one import that starts `src/install` capture early, and the service worker registration if one ships) | Review Focus 2 e2e; install card rules; About link at the bottom of My bowls; keeps `data-testid="page-my"`; fixtures w11, n01 |
| T39a | new `src/pages/build/rebuildReplay.ts` (marks the bowl a Rebuild loads, so the Build page replays it once), new `tests/e2e/my-bowls-rebuild.spec.ts`, new `tests/unit/{rebuild-replay,clipboard-only}.test.ts*`, new `docs/superpowers/plans/tasks/T39a-rebuild-replay-clipboard.md`. Edit scopes (owners merged): this plan (the T39a rows only; plan owner, the coordinator, decided the work in SUMMIT-529); `src/pages/My.tsx` (T39 merged; Rebuild marks the loaded bowl for the replay, and Copy link goes through `getClipboard().copyText` from `src/platform/clipboard.ts` (T36 merged), nothing else); `src/pages/Build.tsx` (T30a merged; the `replay` passed to `Builder` is also true for a bowl Rebuild marked, `onReplayed` clears the mark, and a `holdReveal` prop leaves the Reveal unmounted for a Rebuild's first commit, so it mounts once, after BuilderLayout's mount-time `replaceStep` that finishes running motion; nothing else); `src/components/GroceryList/GroceryList.tsx` (T28 merged; Copy goes through `getClipboard().copyText`, nothing else) | a failing e2e first shows Rebuild plays the same replay a `/s/` link gets, and under reduced motion the bowl shows finished on its first frame, then passes; a replay plays once per Rebuild (a reload or a later visit to `/build` does not replay it); clipboard calls go only through `src/platform/clipboard.ts`, proven by a unit test that scans `src/` outside `src/platform/`; verify, e2e and visual green with no baseline changes |
| T36a | new `docs/superpowers/plans/tasks/T36a-warmup-after-replay.md`, new `tests/unit/share-schedule.test.ts`. Edit scopes (owners merged): this plan (the T36a wave, index and Owns rows only; plan owner, the coordinator, decided the work in SUMMIT-539 from T47's finding 1); `src/share/index.ts` (T36 merged; `schedulePreviewUpload` starts `warmCards` and the preview upload only once the master replay has finished, then in idle time; the upload flow, its Turnstile gate and the `latest` guard unchanged); `src/motion/registry.ts` (T25, T25d merged; one small export that runs a callback once the running `replay` timeline completes, or right away when none is running; `play`, `exit`, `finishAll` and `masterReplay` unchanged). No `src/motion/gsap.ts`, no `src/contracts/**` file and no visual baseline is touched | a failing unit test first shows `warmCards` starts while the replay is still running, then passes: no warm-up starts before the replay completes (natural end, tap to finish, `finishAll()`), and with no replay it still starts after `AFTER_INTRO_MS` plus idle; an emulated Pixel 7 (4x CPU) replay of a shared link shows no frame over 50 ms from photo work (method in `docs/launch.md`); `npm run verify`, `npm run test:e2e` and visual green with no baseline change |
| T35b | new `docs/superpowers/plans/tasks/T35b-card-offthread.md`, new test files. Edit scopes (owners merged): this plan (the T35b wave, index and Owns rows only; plan owner, the coordinator, decided the work in SUMMIT-542 from T36a's PR 91 notes); `src/art/export/{raster.ts,card.ts,svg.ts}` (T35 merged; the card's bowl is drawn in steps, one export layer per task, so no single task rasterizes the whole bowl; `renderBowlSvg` output, `renderCard`'s signature and the card pixels unchanged); `tests/e2e/export/harness.js` and `tests/e2e/export-render.spec.ts` (T35, T35a merged; new harness entry points and new tests only, existing tests unchanged). No `src/router.ts`, `src/motion/gsap.ts`, `src/main.tsx`, `index.html`, `src/contracts/**` file or visual baseline is touched | an emulated Pixel 7 (4x CPU) trace of `/s/<code>` (method in `docs/launch.md`) shows no frame over 50 ms in the first 4.5 s; a test proves the stepped card's pixels equal the one-shot draw's in the same engine; initial JS does not grow; `npm run verify`, `npm run test:e2e` and visual green |
| T35c | new `docs/superpowers/plans/tasks/T35c-webkit-card-deflake.md`, new test files. Edit scopes (owners merged): this plan (the T35c wave, index and Owns rows only); `src/art/export/raster.ts` (T35, T35b merged; only to make the layered and one-shot draws deterministic, for example by waiting for every image to decode before drawing; `renderCard`'s signature and the card pixels on Chromium unchanged); `src/art/export/card.ts` (T35, T35b merged; amended in T35c's PR once the cause was found: only to create the card canvas through `raster.ts`); `tests/e2e/export/harness.js` and `tests/e2e/export-render.spec.ts` (T35, T35b merged; the T35b layered-vs-one-shot comparison only, Chromium stays exact and any WebKit allowance is the measured one-shot-vs-one-shot noise, documented in the test). No `src/router.ts`, `src/share/**`, `src/components/**`, `.github/workflows/**`, `src/contracts/**` file or visual baseline is touched | the T35b layered pixel tests pass 30 repeats on CI WebKit (run ids in the PR) and locally; Chromium comparisons stay exact; `npm run verify`, `npm run test:e2e` and visual green |
| T41 | `scripts/postbuild.d/10-prerender.mjs` (writes `dist/bowls/<slug>/og.jpg` with `renderOgImage`), `scripts/postbuild.d/20-sitemap.mjs`, `src/pages/Archetype.tsx`, new `src/pages/Archetype.module.css` (the page's co-located styles), new `public/robots.txt` (names the sitemap) | 12 static pages with recipe HTML and OG; the landing's links (T38) resolve; keeps `data-testid="page-archetype"`; fixture w13 |
| T41a | new `docs/superpowers/plans/tasks/T41a-preview-noindex.md`, new `tests/unit/sitemap-postbuild.test.ts`. Edit scopes (owners merged): `docs/superpowers/plans/2026-12-02-slop-bowl-club-implementation.md` (the T41a index and Owns rows only; plan owner, the coordinator, decided them in SUMMIT-535); `scripts/postbuild.d/20-sitemap.mjs` (T41 merged; a preview flag only: with `SBC_NOINDEX=1` it writes a `Disallow: /` robots.txt with no Sitemap line and appends an `X-Robots-Tag: noindex` rule to `dist/_headers`; without the flag robots.txt and sitemap.xml stay byte-identical); `.github/workflows/preview.yml` (T03 merged; the Build step's `env` in the unprivileged build job only: add `SBC_NOINDEX: "1"`) | a unit test (red first) proves the preview build writes `Disallow: /`, no Sitemap line and the noindex header rule, and that the production build's robots.txt, sitemap.xml and `_headers` are unchanged; the PR's own preview serves `Disallow: /` and `x-robots-tag: noindex` (curl evidence in the PR); verify and e2e green |
| T42 | `src/pages/About.tsx`, `.github/ISSUE_TEMPLATE/removal.yml` | the content checklist from the spec's Operations section |
| T43 | `.github/workflows/site-health.yml` | opens an issue on failure; fails if Turnstile is in test mode in production; Cloudflare usage notifications configured (documented) |
| T45 | `src/share/video/*`, new `src/components/VideoProgress/` (the cancellable progress ring). Edit scopes (owners merged): `src/components/Reveal/Reveal.tsx` (the `reveal-save-video` action only: hidden when `canExportVideo()` is false, labeled "Share video" where files can be shared); `src/components/ShareSheet/` (its Save video row only); `src/pages/Build.tsx` (mount `VideoProgress` only, and route `onSaveVideo` through it). Amended in T45's first commit (Ownership rules, rule 5; owners merged): `src/share/actions.ts` (remove `saveVideo`, whose export, delivery and failure handling move to `src/share/video/`); `tests/unit/reveal.test.tsx` (the Save video assertions only: the action is now feature-detected); `tests/e2e/share.spec.ts` (the "Save video says it is not ready yet" test only: it becomes the hidden-without-WebCodecs case); `src/dev/fixtures/w20-share.ts` (its comment and `expect` for the Save video row only); the visual baselines that change because Save video now shows where the browser can encode it (`tests/visual/__screenshots__/{w07,w07-shared,w08,w20-share,w20-share-desktop}-*.png`) | the spec's Video export section; lazy chunk; feature-detected; cancellable |
| T47 | `docs/launch.md`, `README.md`. Edit scope (T46 merged): `lighthouserc.json` (the URL list only) | emulated device perf recorded (Pixel 7 and iPhone 13 profiles); Lighthouse at 90 or above on production; PageSpeed report URL saved with date; portfolio README. A fix that the pass finds is a new lettered task (Ownership rules, rule 5), never an edit inside T47 |
| T21b | new `docs/superpowers/plans/tasks/T21b-mobile-perf.md`, new `src/components/IngredientCard/artGate.ts`, new `tests/unit/card-art-gate.test.tsx`, new `tests/unit/router-preload.test.ts`, new `tests/unit/video-probe-timing.test.ts`, new `tests/unit/popover-resize.test.tsx`. Edit scopes (owners merged): this plan (the T21b wave, index and Owns rows only; plan owner, the coordinator, decided the work in SUMMIT-540); `src/router.ts` (T21 merged; start loading the page module of the route the app opens on when the router module loads, so `/build` and `/s/:code` fetch their chunks without waiting for the first render; route table, matching, history and the exported API unchanged); `src/components/IngredientCard/IngredientCard.tsx` and `IngredientCard.module.css` (T22 merged; the card photo stays `hidden`, so its lazy load does not start, until the art gate opens once the bowl's own art has painted; `.img[hidden]` gets `display: none`; no prop, test id, `src`, `data-art` state, visible style or motion change). `src/share/video/index.ts` (T45 merged; coordinator decision on PR 93: the H.264 encoder probe starts after the first frame and an idle slot instead of at module load; `canExportVideo`, `useCanExportVideo`, `exportVideo` and Save video's pending-then-shown behavior unchanged); `src/components/Popover/Popover.tsx` (T21a, T11b, T11c merged; coordinator decision on PR 93: while open, a ResizeObserver on the panel runs `place()` again when its size changes, so content that grows after opening stays anchored; disconnected on close and unmount; the registered open and close fades, focus handling and props unchanged). No `src/contracts/**`, other `src/share/**`, `src/motion/**`, `src/pages/build/rebuildReplay.ts`, `.github/workflows/**` file and no visual baseline is touched; the initial JS budget in `npm run size` does not grow | local Lighthouse 13 mobile, median of 3 against a production build served by `wrangler dev`, is 93 or above on `/`, `/build` and `/s/ARAEQlMcSNH0WKjM4PUJIA`, with before and after numbers in the PR; a failing unit test first shows a card photo free to load before the bowl paints and the router waiting for the first render to fetch the page chunk; `npm run verify`, `npm run test:e2e` and visual green |

## Wave 6: Art polish (after the flows)

Starts once T30a to T30d and T38 are merged and the flows are validated on placeholders. T47 runs last, after this wave, and re-measures decode time and memory on the real kits.

Why T18a comes first: every fixture sets `flags: { art: "placeholder" }`, but nothing reads the flag yet. Without it, each kit would change every baseline that shows its item, and T44a to T44d, running in parallel, would all re-render the same images.

| Task | Owns | Consumes | Done when |
|---|---|---|---|
| T18a | Edit scopes (owners merged): `scripts/art/build-manifest.mjs` (also emit the placeholder entry for ids that have a kit), `src/art/placement.ts` (`getArt` honors an art mode), `src/dev/FixtureRoute.tsx` (set the mode from `flags.art`); `src/components/IngredientCard/IngredientCard.tsx` (T22 merged) and `src/components/SauceChip/SauceChip.tsx` (T27 merged) (read their art through the mode-aware lookup in `placement.ts` instead of the manifest directly, the import and lookup only; found in T18a: both bypass `getArt`, so a kit would change every card and chip baseline); new `tests/unit/art-mode.test.ts` | C6, C9 | with a temporary kit for one id, a fixture with `art: "placeholder"` renders the placeholder and its baseline is unchanged, and one with `art: "kits"` renders the kit; production (no fixture route) always uses kits where they exist |
| T18 | `scripts/art/pipeline/*`, `scripts/art/generate/*`, new `scripts/art/lint.mjs` and the npm scripts `art:generate` and `art:lint`, `.github/workflows/art-generate.yml`, `src/art/kits/{rice-jasmine,chicken-thigh,broccoli}/*`, new `src/dev/fixtures/kit-{rice-jasmine,chicken-thigh,broccoli}.ts` (`art: "kits"`) and their baselines | C6 | `npm run art:generate -- <id>` calls the generator chosen in D-ImageGen with a fixed prompt template (top-down 90 degrees, plain neutral background, soft even light) and a recorded seed, then cuts out with BiRefNet (MIT) on the runner and normalizes color; it produces the hero, the pile and 3 to 6 single-piece cutouts per item (the pieces the build animation drops in); Wikimedia Commons photos are used as-is where they pass the checklist; the pipeline reruns from the recorded inputs; `npm run art:lint` passes on the 3 kits; review notes in `docs/spikes/art-pipeline.md` |
| T44a to T44d | `src/art/kits/<id>/*`, new `src/dev/fixtures/kit-<id>.ts` (`art: "kits"`) and `tests/visual/__screenshots__/kit-<id>-*.png`, for their items only; no other baseline changes (T18a keeps the rest on placeholders) | C6, T18 | every item passes the art checklist and `npm run art:lint`; the build regenerates the manifest, credits and `ART_VERSION` (nothing generated is committed) |

## M2

| Task | Owns | Done when |
|---|---|---|
| T48 | `migrations/0002_m2.sql` (every M2 table and index from the spec sketch, including `bowls.score`), `worker/m2/bowls.ts` | publish is idempotent on the canonical code; server derives every field |
| T49 | `worker/m2/ratings.ts`, `src/lib/score.ts` | one D1 batch per rating; Bayesian score per spec; re-rate delta |
| T50 | `worker/m2/feed.ts` | keyset pagination; filters; 60 s isolate cache; leaderboard |
| T51 | `src/pages/Published.tsx`, `src/components/Spoons/`, `worker/m2/published-meta.ts`. Edit scope (M1 merged): `src/pages/Build.tsx` (pass the Reveal's `onPublish` only; the Reveal already renders "Post to the Slop Feed" when it is set) | fixture w16 |
| T52 | `src/pages/Feed.tsx`, `src/components/Feed/` | fixture w15 |

Route stubs: T31 registers every route in the spec's API table, M2 included. Each M2 route points at a stub file under `worker/m2/` that returns 501. Ownership of each stub file passes to the M2 task that fills it (T48 `worker/m2/bowls.ts`, T49 `ratings.ts`, T50 `feed.ts`, T51 `published-meta.ts`), so no M2 task edits `worker/router.ts`.
