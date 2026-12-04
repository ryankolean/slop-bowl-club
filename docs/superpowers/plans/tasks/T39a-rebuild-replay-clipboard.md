# T39a: Rebuild from My bowls replays; clipboard through the platform adapter

Jira: SUMMIT-529. Wave 5, lane pages, depends on T39 and T36. Owns: the plan's T39a row.

## Decisions (coordinator, not reopened)

1. Rebuild lands on the Reveal and plays the same master replay a `/s/` link gets.
2. Clipboard writes go through `src/platform/clipboard.ts` (added by T36), never `navigator.clipboard`.
3. The w11, w11-empty and n01 fixtures keep seeding storage themselves.

## Steps

- [x] First commit: the T39a index, wave and Owns rows.
- [x] Red: `tests/unit/clipboard-only.test.ts` scans `src/` outside `src/platform/` and finds
      `src/pages/My.tsx` and `src/components/GroceryList/GroceryList.tsx`.
- [x] Red: `tests/e2e/my-bowls-rebuild.spec.ts` (fake clock, full motion) finds the bowl already
      finished 400 ms after Rebuild.
- [x] Green, clipboard: My bowls' Copy link and the grocery list's Copy call `getClipboard().copyText`.
- [x] Green, replay: My bowls marks the decoded bowl object (`src/pages/build/rebuildReplay.ts`); the
      Build page replays while the store holds that object and clears the mark when the replay starts.
- [x] Root cause of the first green attempt staying red: BuilderLayout's mount effect calls
      `history.replaceStep`, the Navigation API reports it as a navigation, and `finishAll()` ends a
      replay started in the same commit. A shared link escapes this because its load lands one commit
      later. For a Rebuild, the Build page now holds the Reveal slot empty for its first commit (not
      painted) and a layout effect arms it, so the Reveal mounts once, after BuilderLayout's mount
      effects, and the replay survives. A remount (an earlier attempt) ran the Reveal's slam, haptic
      and preview upload twice; the e2e counts the name's mount focus to pin that.
- [x] Once per Rebuild: Back to My bowls and Forward again, and a reload, show no layer below full
      opacity in the first 400 ms (a replay starts later wedges from 0).
- [x] Reduced motion: no layer is below full opacity from the first frame.
- [x] Verify: `npm run verify`, `npm run test:e2e`, visual with no baseline changes.
