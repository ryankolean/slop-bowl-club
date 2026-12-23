// @vitest-environment node
/// <reference types="node" />
// T66: the drawn frames. The SVGs are generated and committed, so these tests read the real files
// and run the real script against a temp copy.
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { COLOR } from "../../src/styles/tokens.ts";

const repo = join(import.meta.dirname, "../..");
const script = join(repo, "scripts/frames/build.mjs");
const committed = join(repo, "src/styles/frames");

const FRAMES = [
  "card-rest",
  "card-selected",
  "card-error",
  "pill-rest",
  "pill-primary",
  "pill-selected",
  "pill-disabled",
  "pill-ink",
  "sheet-rest",
  "circle-rest",
  "circle-selected",
  "track-rest",
  "fill-rest",
];
const FILES = FRAMES.flatMap((f) => [1, 2, 3].map((v) => `${f}-${v}.svg`)).sort();
const CLASSES = ["card", "pill", "sheet", "circle", "track", "fill"];

const temps: string[] = [];
afterEach(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "sbc-frames-"));
  temps.push(dir);
  return dir;
}

function run(...args: string[]): { status: number | null; stderr: string } {
  const r = spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
  return { status: r.status, stderr: r.stderr };
}

function files(dir: string): Record<string, string> {
  return Object.fromEntries(
    readdirSync(dir)
      .sort()
      .map((f) => [f, readFileSync(join(dir, f), "utf8")]),
  );
}

const read = (name: string): string => readFileSync(join(committed, name), "utf8");
const css = (): string => readFileSync(join(repo, "src/styles/frames.css"), "utf8");

describe("frames:build", () => {
  it("draws every shape and state in three variants, the same bytes on every run", () => {
    const [a, b] = [tempDir(), tempDir()];
    expect(run("--out", a).status).toBe(0);
    expect(run("--out", b).status).toBe(0);
    expect(Object.keys(files(a))).toEqual(FILES);
    expect(files(a)).toEqual(files(b));
  });

  it("passes --check on the committed files", () => {
    const r = run("--check");
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
  });

  it("fails --check on a missing folder without creating it", () => {
    const dir = join(tempDir(), "none");
    expect(run("--check", "--out", dir).status).toBe(1);
    expect(existsSync(dir)).toBe(false);
  });

  it("fails --check on a changed byte, a missing file and a file it did not draw", () => {
    const dir = tempDir();
    cpSync(committed, dir, { recursive: true });
    expect(run("--check", "--out", dir).status).toBe(0);

    appendFileSync(join(dir, "card-rest-1.svg"), " ");
    const changed = run("--check", "--out", dir);
    expect(changed.status).toBe(1);
    expect(changed.stderr).toContain("card-rest-1.svg");

    run("--out", dir);
    rmSync(join(dir, "pill-rest-2.svg"));
    expect(run("--check", "--out", dir).status).toBe(1);

    run("--out", dir);
    writeFileSync(join(dir, "card-old-1.svg"), "<svg/>");
    expect(run("--check", "--out", dir).status).toBe(1);
  });
});

/** Every contour of the line path in viewBox units, sampled five times along each curve. */
function contours(svg: string): [number, number][][] {
  const d = /data-line="" d="([^"]+)"/.exec(svg)?.[1] ?? "";
  const out: [number, number][][] = [];
  let [x, y] = [0, 0];
  for (const m of d.matchAll(/([MczZ])([^MczZ]*)/g)) {
    const n = (m[2]?.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
    if (m[1] === "M") {
      [x, y] = [n[0] ?? NaN, n[1] ?? NaN];
      out.push([[x, y]]);
    } else if (m[1] === "c") {
      for (let i = 0; i < n.length; i += 6) {
        const [x1 = NaN, y1 = NaN, x2 = NaN, y2 = NaN, dx = NaN, dy = NaN] = n.slice(i, i + 6);
        for (const t of [0.2, 0.4, 0.6, 0.8, 1]) {
          const [a, b, c] = [3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2, t ** 3];
          out.at(-1)?.push([x + a * x1 + b * x2 + c * dx, y + a * y1 + b * y2 + c * dy]);
        }
        x += dx;
        y += dy;
      }
    }
  }
  return out;
}

const viewBox = (svg: string): [number, number] => {
  const m = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
  return [Number(m?.[1]), Number(m?.[2])];
};

describe("frame files", () => {
  it.each(FILES)("%s is a small, plain drawing in token colors", (name) => {
    const svg = read(name);
    const [w, h] = viewBox(svg);
    expect(w).toBeGreaterThan(0);
    expect(h).toBeGreaterThan(0);
    // border-image needs a real size, or the slices are cut from the wrong scale.
    expect(svg).toContain(`width="${w}" height="${h}"`);
    expect(svg).not.toMatch(/<(filter|script|image|text|foreignObject|style|use)\b|href|url\(/);
    expect(Buffer.byteLength(svg)).toBeLessThan(3072);
    const tokens = new Set<string>(Object.values(COLOR).filter((c) => typeof c === "string"));
    const used = [...svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map((m) => m[1] ?? "");
    expect(used.length).toBeGreaterThan(0);
    for (const c of used) if (c !== "none") expect(tokens, c).toContain(c);
    expect(svg.match(/#[0-9a-f]+/gi)?.every((c) => used.includes(c))).toBe(true);
  });

  it("draws neighboring variants differently, and keeps one variant's wobble across states", () => {
    for (const f of FRAMES) {
      const lines = [1, 2, 3].map((v) => JSON.stringify(contours(read(`${f}-${v}.svg`))));
      expect(new Set(lines).size, f).toBe(3);
    }
    const line = (f: string) => contours(read(f));
    expect(line("pill-rest-2.svg")).toEqual(line("pill-primary-2.svg"));
  });

  // Radius of the line's middle, and the least sway that still reads as drawn at that size.
  it.each([
    ["card", 11, 0.4],
    ["pill", 21, 0.4],
    ["sheet", 11, 0.4],
    ["circle", 17, 0.1],
    ["track", 5, 0.25],
    ["fill", 5, 0.25],
  ] as const)("sways the line of a %s by a little, never more than 1.2 px", (shape, r, least) => {
    for (const v of [1, 2, 3]) {
      const svg = read(`${shape}-rest-${v}.svg`);
      const [w, h] = viewBox(svg);
      // The ideal line is a rounded box 3 px inside the image. A sheet's runs on 39 px past the
      // image, which crops its bottom away.
      const bottom = shape === "sheet" ? h + 39 : h - 3;
      const [cx, cy] = [w / 2, (3 + bottom) / 2];
      const [outer = [], inner = []] = contours(svg);
      expect(outer.length).toBe(inner.length);
      const off = outer.map(([ox, oy], i) => {
        const [ix, iy] = inner[i] ?? [NaN, NaN];
        const px = Math.abs((ox + ix) / 2 - cx) - (cx - 3 - r);
        const py = Math.abs((oy + iy) / 2 - cy) - (cy - 3 - r);
        return px > 0 && py > 0 ? Math.hypot(px, py) - r : Math.max(px, py) - r;
      });
      const worst = Math.max(...off.map(Math.abs));
      expect(worst).toBeLessThanOrEqual(1.2);
      expect(worst).toBeGreaterThan(least);
    }
  });

  it("leaves the shade off a disabled frame", () => {
    expect(read("pill-disabled-1.svg")).not.toContain(COLOR.cardShade);
    expect(read("pill-rest-1.svg")).toContain(COLOR.cardShade);
    expect(read("pill-primary-1.svg")).toContain(COLOR.accentShade);
  });
});

/** Top-level rules as [selector, body]; at-rules keep their nested text as the body. */
function rules(text: string): [string, string][] {
  const out: [string, string][] = [];
  const src = text.replace(/\/\*[\s\S]*?\*\//g, "");
  let [depth, start, open] = [0, 0, 0];
  for (let i = 0; i < src.length; i++) {
    if (src[i] === "{" && depth++ === 0) open = i;
    if (src[i] === "}" && --depth === 0) {
      out.push([src.slice(start, open).trim(), src.slice(open + 1, i)]);
      start = i + 1;
    }
  }
  return out;
}

describe("frames.css", () => {
  it("names every frame in three variants, plus a default for a frame used on its own", () => {
    const root = rules(css()).find(([s]) => s === ":root")?.[1] ?? "";
    for (const f of FRAMES) {
      const name = `--frame-${f.replace(/-rest$/, "")}`;
      for (const v of [1, 2, 3])
        expect(root).toContain(`${name}-${v}: url("./frames/${f}-${v}.svg");`);
      expect(root).toContain(`${name}: var(${name}-1);`);
    }
  });

  it.each(CLASSES)(".frame-%s keeps a plain border and background under the drawing", (c) => {
    const body = rules(css()).find(([s]) => s === `:where(.frame-${c})`)?.[1] ?? "";
    expect(body).toMatch(/\bborder: [^;]+ solid var\(--c-[a-z-]+\);/);
    expect(body).toMatch(/\bbackground: var\(--c-[a-z-]+\)/);
    // `border` resets border-image, so the drawing has to come after it.
    expect(body.indexOf("border-image:")).toBeGreaterThan(body.indexOf("border:"));
    expect(body).toContain(`var(--frame-${c})`);
    // Nothing that could change the box, beyond the border the component may set itself.
    expect(body).not.toMatch(/\b(margin|padding|width|height|position|display|inset)\s*:/);
  });

  it("cuts each frame where its corners end", () => {
    const grid: Record<string, [w: number, h: number]> = {};
    for (const c of CLASSES) grid[c] = viewBox(read(`${c}-rest-1.svg`));
    for (const [c, [w, h]] of Object.entries(grid)) {
      const body = rules(css()).find(([s]) => s === `:where(.frame-${c})`)?.[1] ?? "";
      const slice = Number(/var\(--frame-[a-z]+\)\s+(\d+)/.exec(body)?.[1]);
      expect(slice, c).toBeGreaterThan(0);
      expect(slice * 2, c).toBeLessThanOrEqual(Math.min(w, c === "sheet" ? w : h));
    }
  });

  it("picks the variant by position, for the frame itself and for a slot around it", () => {
    const all = rules(css());
    for (const c of CLASSES)
      for (const [v, n] of [
        [1, "3n + 1"],
        [2, "3n + 2"],
        [3, "3n + 3"],
      ] as const) {
        for (const sel of [
          `:where(.frame-${c}:nth-child(${n}))`,
          `:where(.frame-slot:nth-child(${n}) > .frame-${c})`,
        ]) {
          const body = all.find(([s]) => s === sel)?.[1] ?? "";
          expect(body, sel).toContain(`--frame-${c}: var(--frame-${c}-${v});`);
        }
      }
  });

  it("drops the drawing in forced colors, so the plain border shows", () => {
    const body = rules(css()).find(([s]) => s === "@media (forced-colors: active)")?.[1] ?? "";
    for (const c of CLASSES) expect(body).toContain(`.frame-${c}`);
    // Not the shorthand: the build's minifier empties it, and the drawing would stay.
    expect(body).toMatch(/border-image-source: none !important;/);
  });

  it("loads with the app", () => {
    expect(readFileSync(join(repo, "src/main.tsx"), "utf8")).toContain(
      'import "./styles/frames.css";',
    );
  });
});

describe("drawn look tokens", () => {
  it("adds the four approved colors", () => {
    expect(COLOR).toMatchObject({
      line: "#3d2614",
      cardShade: "#eadcc2",
      accentShade: "#96300f",
      selected: "#fff3e4",
    });
  });
});
