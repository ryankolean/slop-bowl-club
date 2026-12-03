# T10: Contracts C6 and C7, art manifest, placement and motion

Jira: SUMMIT-460. Contracts: [C6](../../../factory/contracts.md#c6-art-manifest-placement-and-export-task-t10-implemented-by-t18-t24-t35-t44a-to-t44d), [C7](../../../factory/contracts.md#c7-motion-task-t10-implemented-by-t25-t19-is-a-throwaway-spike). Branch: `claude/t10-contract-c6-c7-f455a1`.

Owns: `src/art/{types,placement}.ts`, `src/art/kit.schema.json`, `scripts/art/build-manifest.mjs`, `src/motion/{types,registry}.ts`, `tests/contract/{art,motion}.test.ts`, this plan. Hand-offs: `placement.ts` to T24, `registry.ts` to T25.

## Shape decisions

- `src/art/types.ts` holds the C6 types (`Wedge`, `PiecePlacement`, `PlacementArea`, `ManifestEntry`, `Manifest`, `KitSidecar`) and the geometry constants (`BOWL`, `PIECE_BASE`, `SHARED_ART_IDS`).
- A kit sidecar is `ArtEntry` with every `Img` reduced to `{ w, h }` (the script fills `src` from the files next to `kit.json`), plus `placeholder: boolean`. `kit.schema.json` is the single source for its shape; the script validates every sidecar against it and fails the build on the first error.
- The generated `manifest.ts` imports each image with `?url&no-inline`, so Vite fingerprints it and never inlines art into the JS bundle.
- Placeholders: ingredient ids are the `placeholders/*.webp` names except the shared ids, component ids are the `placeholders/sauces/*.svg` names. `cup` and `bottle` get an inline vector stub until T44d. Placeholder entries have no `pile` or `pieces`, so `pieceCount` consumers show only the hero.
- `ART_VERSION`: first 8 hex of SHA-256 over sorted `path\0bytes\0` records of the C6 inputs (`src/art/**` minus the 3 generated files, `src/data/**`, `src/lib/{colormix,name,placement}.ts`, `src/styles/tokens.ts`, font files under `src/styles/fonts/` and `public/fonts/`, plus the script itself, since it writes the `cup` and `bottle` stubs). Dotfiles and symlinks are skipped. Missing inputs are skipped, so the script runs before T06 and T11 land.
- The script takes `--root <dir>` so tests build a throwaway copy of the tree instead of writing into the real `src/art`.
- Stub tests: `contractIt` (T11) is not on main yet, and contract-guard forbids `.fails`. Each placement test in `art.test.ts` therefore picks its body from the module's `__STUB__` flag: the stub branch asserts the safe fake, the spec branch asserts the spec values. When T24 deletes `__STUB__`, the spec branch runs with no test edit (checked against a throwaway implementation). `motion.test.ts` covers labels and durations only, as C7 says, and holds for the stub and T25 alike.
- Registry stub: every entrance and sauce entrance is the reduced-motion fallback (one 150 ms opacity fade with the `land`, `settle` and `end` labels), so consumers can play real timelines before T25. `play`, `exit` and `finishAll` keep a map and jump timelines to their end.

## Steps

- [x] Baseline `npm run verify` on the untouched branch (green).
- [x] Write `tests/contract/art.test.ts` and `tests/contract/motion.test.ts`. Run: fail (modules missing).
- [x] Write `src/art/types.ts`, `src/art/kit.schema.json`, `src/art/placement.ts` (stub).
- [x] Rewrite `scripts/art/build-manifest.mjs`: placeholders, kits, schema validation, credits, `ART_VERSION`.
- [x] Write `src/motion/types.ts`, `src/motion/registry.ts` (stub). Contract tests green.
- [x] `npm run verify` green; PR with the Contract section filled.
