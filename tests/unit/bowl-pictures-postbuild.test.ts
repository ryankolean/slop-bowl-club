// @vitest-environment node
// scripts/postbuild.d/12-bowl-pictures.mjs (T71): the 12 house bowls as small WebP pictures for the
// landing's popular bowls and the recipe pages.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PICTURE_PX, pictureSrc } from "../../src/components/MyBowls/BowlPicture.tsx";
import { ARCHETYPES } from "../../src/data/index.ts";

const SCRIPT = join(import.meta.dirname, "../../scripts/postbuild.d/12-bowl-pictures.mjs");
const MAX_BYTES = 40_000;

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
  it("writes one picture per house bowl, where the pages ask for it", () => {
    expect(run.status, String(run.stderr)).toBe(0);
    expect(readdirSync(join(dist, "bowls")).sort()).toEqual(
      ARCHETYPES.map((a) => `${a.slug}.webp`).sort(),
    );
    for (const a of ARCHETYPES) expect(pictureSrc(a.slug)).toBe(`/bowls/${a.slug}.webp`);
  });

  it.each(ARCHETYPES.map((a) => a.slug))(
    "%s is a clear-ground WebP under 40 KB, the size the page reserves",
    (slug) => {
      const file = readFileSync(join(dist, "bowls", `${slug}.webp`));
      expect(file.byteLength).toBeLessThan(MAX_BYTES);
      expect(file.toString("latin1", 0, 4)).toBe("RIFF");
      // The extended header carries the alpha flag and the canvas size, less one, in 24 bits each.
      expect(file.toString("latin1", 8, 16)).toBe("WEBPVP8X");
      expect(file.readUInt8(20) & 0x10).toBe(0x10);
      expect(file.readUIntLE(24, 3) + 1).toBe(PICTURE_PX);
      expect(file.readUIntLE(27, 3) + 1).toBe(PICTURE_PX);
    },
  );
});
