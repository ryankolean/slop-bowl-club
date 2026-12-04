# T18a: fixtures honor `flags.art`

Jira: [SUMMIT-524](https://ryan-kolean.atlassian.net/browse/SUMMIT-524). Contracts: C6, C9. Deps:
T30a to T30d, T38.

Every fixture sets `flags: { art: "placeholder" }` (C9), but nothing read it, so a kit landing
would change every baseline that shows its item. This task makes the flag real, so the kit tasks
(T18, T44a to T44d) only add `kit-<id>` fixtures and baselines.

## Design

- `scripts/art/build-manifest.mjs`: the generated `manifest.ts` also exports `placeholders`, the
  placeholder entry of every id a kit replaced, and `kitIds`, every kit id. A kit for a new id has
  no placeholder entry, so placeholder mode finds nothing for it, as before it landed. With no kits
  both are empty. Step 4's write-only-on-change guard (T01a) is unchanged.
- `src/art/placement.ts`: an art mode, `"kits"` by default. `setArtMode` / `getArtMode`, and
  `findArt(id)`, the mode-aware lookup without the unknown-id fallback. `getArt` is `findArt` plus
  the fallback. In `"placeholder"` mode, an id with a kit returns its pre-kit entry, the exact
  object the manifest held before the kit, so baselines cannot change.
- `src/dev/FixtureRoute.tsx`: sets the mode from `flags.art` (default `"placeholder"`, as C9 says
  baselines force it) during render, so the app's first render already reads it, and again in a
  layout effect. Leaving the route restores `"kits"` one microtask later, skipped when a StrictMode
  remount has already mounted it again. `<App>` is keyed by the mode, so memoized art never
  survives a mode switch. The T11a/T11b ready logic is untouched.
- Production never mounts the fixture route, so the mode stays `"kits"`.
- Plan amendment (first commit): `IngredientCard.tsx` and `SauceChip.tsx` read `manifest[id]`
  directly, bypassing `getArt`. They now use `findArt` (import and lookup only), so cards and
  chips follow the mode too.

## Steps

- [x] Plan amendment for the card and chip lookups as the first commit.
- [x] Failing test first: `tests/unit/art-mode.test.ts` (getArt modes, card and chip art per mode,
      fixture route sets and restores the mode, the generator emits `placeholders`). Red on main.
- [x] Generator, placement mode, fixture route, card and chip lookups.
- [x] With a temporary kit for one id (not committed): an `art: "placeholder"` fixture renders the
      placeholder and screenshots identical to the no-kit run; an `art: "kits"` fixture renders the
      kit.
- [x] No visual baseline changes.
- [x] `npm run verify`, `npm run test:e2e`, visual.
