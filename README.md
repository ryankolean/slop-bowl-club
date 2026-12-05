# Slop Bowl Club

Build your slop bowl: pick a base, a protein, veggies and a sauce you mix yourself, and watch every pick drop into a top-down bowl of real-looking food. Finish it, get a generated name, full macros and a grocery list, then share it as a link, an image card or a 6 second video.

**Live:** https://slop-bowl-club.ryan-kolean.workers.dev

![Slop Bowl Club share card](https://slop-bowl-club.ryan-kolean.workers.dev/og-default.png)

## What it does

- **Four-step builder:** Base, Protein, Veggies, Sauce, then a Reveal. Ingredient cards show a photo, macros for the chosen portion (Light, Regular, Extra) and allergen tags.
- **Motion first:** every pick animates into the bowl with GSAP, a live protein meter counts up under it, and a full bowl wobbles instead of silently disabling cards. Everything respects `prefers-reduced-motion`.
- **Sauce station:** build a sauce from its parts (base, heat, acid, sweet, aromatics); known combos are recognized and named.
- **Reveal:** generated bowl name, recipe in grams, sauce amounts, macros, diet badge, allergens, a servings stepper for meal prep and a grocery list.
- **Sharing:** the link encodes the whole bowl (no account, no database lookup), with per-bowl link previews, story and square image cards, and an MP4 video export encoded in the browser with WebCodecs.
- **My bowls:** saved locally, rebuilt in one tap.
- **Archetype pages:** 12 prerendered recipe pages under `/bowls/<slug>`, listed in `sitemap.xml`.

## Stack

- Vite, React 19, TypeScript (strict)
- GSAP with `@gsap/react` and DrawSVG
- Mediabunny plus WebCodecs for in-browser H.264 video export (lazy chunk)
- Cloudflare Workers (static assets plus a small API), D1 (analytics and share images) and Turnstile, all on the free tier
- Vitest (unit, contract and Worker tests), Playwright (e2e on emulated Pixel 7 and iPhone 13, visual and axe checks), Lighthouse CI
- GitHub Actions: CI, preview deploys per PR, production deploy on merge to `main`

Budgets: initial JS under 200 KB gzipped (about 115 KB today), Lighthouse mobile Performance and Accessibility at 90 or above. Launch measurements live in [docs/launch.md](docs/launch.md).

## How it was built

The app was built by a "software factory": parallel Claude Code agents, one task per branch, worktree and pull request, each reviewed in CI and merged by the owner.

1. **Spec first.** One design doc is the source of truth: [docs/superpowers/specs/2026-11-30-slop-bowl-club-design.md](docs/superpowers/specs/2026-11-30-slop-bowl-club-design.md), with [wireframes](docs/wireframes/) and [ingredient research](docs/research.md).
2. **A plan with file ownership.** The [implementation plan](docs/superpowers/plans/2026-12-02-slop-bowl-club-implementation.md) splits the work into tasks (T01 to T52, plus lettered follow-ups) in dependency waves. Every task owns an exact list of files, so tasks running at the same time never touch the same file, and every task has "Done when" items that need evidence in its PR.
3. **Contracts.** Shared interfaces were written and reviewed before code: [docs/factory/contracts.md](docs/factory/contracts.md), pinned by contract tests that only a labeled change may edit.
4. **Guard rails.** [AGENTS.md](AGENTS.md) and [CLAUDE.md](CLAUDE.md) set the rules for every agent; CI runs typecheck, lint, unit, contract, Worker, e2e, visual and Lighthouse checks, and a Claude review grades each PR against [REVIEW.md](REVIEW.md).
5. **Spikes before risk.** Motion and video export were proven in spikes first: [docs/spikes/](docs/spikes/).

The factory docs explain the setup end to end: [docs/factory/](docs/factory/README.md) (scaffold, CI, Cloudflare, visual checks, open decisions).

## Local development

Node 26 (`.nvmrc`) and npm.

| Command | What it does |
|---|---|
| `npm ci` | install exact versions |
| `npm run dev` | Vite dev server (UI only) |
| `npm run dev:worker` | `wrangler dev` with local D1 and Turnstile test keys (full app) |
| `npm run verify` | typecheck, lint, unit, contract and Worker tests, build, size budget |
| `npm run test:e2e` | Playwright flows |
| `npm run test:visual` | screenshot and layout checks |
| `npm run art:manifest` | regenerate the art manifest and credits from the kit sidecars |
| `npm run db:migrate:local` | apply D1 migrations locally |

Test and dev runs are silent: automation hard-mutes audio, and Chromium runs with `--mute-audio`.

## Credits and license

Ingredient art sources and licenses: [docs/credits.md](docs/credits.md). Code: MIT (`package.json`).
