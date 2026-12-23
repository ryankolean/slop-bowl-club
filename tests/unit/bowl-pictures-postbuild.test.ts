// @vitest-environment node
// scripts/postbuild.d/12-bowl-pictures.mjs (T71): the 12 house bowls as small WebP pictures for the
// landing's popular bowls and the recipe pages.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PICTURE_PX, SMALL_PX, pictureSrc } from "../../src/components/MyBowls/BowlPicture.tsx";
import { ARCHETYPES } from "../../src/data/index.ts";

const SCRIPT = join(import.meta.dirname, "../../scripts/postbuild.d/12-bowl-pictures.mjs");
const MAX_BYTES = 40_000;
const MAX_SMALL_BYTES = 16_000;

let dist: string;
let run: ReturnType<typeof spawnSync>;

beforeAll(() => {
  dist = mkdtempSync(join(tmpdir(), "sbc-pictures-"));
  run = spawnSync(process.execPath, [SCRIPT, "--dist", dist], { encoding: "utf8" });
}, 180_000);

afterAll(() => {
  rmSync(dist, { recursive: true, force: true });
});

describe("bowl pictures postbuild", () => {
  it("writes a full and a small picture per house bowl, where the pages ask for them", () => {
    expect(run.status, String(run.stderr)).toBe(0);
    expect(readdirSync(join(dist, "bowls")).sort()).toEqual(
      ARCHETYPES.flatMap((a) => [`${a.slug}.webp`, `${a.slug}-small.webp`]).sort(),
    );
    for (const a of ARCHETYPES) {
      expect(pictureSrc(a.slug)).toBe(`/bowls/${a.slug}.webp`);
      expect(pictureSrc(a.slug, true)).toBe(`/bowls/${a.slug}-small.webp`);
    }
  });

  it.each(
    ARCHETYPES.flatMap((a) => [
      { file: `${a.slug}.webp`, px: PICTURE_PX, max: MAX_BYTES },
      { file: `${a.slug}-small.webp`, px: SMALL_PX, max: MAX_SMALL_BYTES },
    ]),
  )(
    "$file is a clear-ground WebP within its byte limit, the size the page reserves",
    ({ file: name, px, max }) => {
      const file = readFileSync(join(dist, "bowls", name));
      expect(file.byteLength).toBeLessThan(max);
      expect(file.toString("latin1", 0, 4)).toBe("RIFF");
      // The extended header carries the alpha flag and the canvas size, less one, in 24 bits each.
      expect(file.toString("latin1", 8, 16)).toBe("WEBPVP8X");
      expect(file.readUInt8(20) & 0x10).toBe(0x10);
      expect(file.readUIntLE(24, 3) + 1).toBe(px);
      expect(file.readUIntLE(27, 3) + 1).toBe(px);
    },
  );
});
