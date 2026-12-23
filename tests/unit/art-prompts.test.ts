// @vitest-environment node
/// <reference types="node" />
// T54 (SUMMIT-547): the painted art prompts follow the brand guide's template (section 7). CI has
// no T5 tokenizer, so it checks the recorded counts; scripts/art/count-tokens.py re-counts locally.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { INGREDIENTS, REGISTRY } from "../../src/data/index.ts";

type Item = {
  id: string;
  kind: string;
  size: number;
  seeds: number[];
  framing: string;
  example?: string;
  words: number;
  t5Tokens: number;
};
type Prompts = { style: string; maxT5Tokens: number; items: Item[] };

const repo = join(import.meta.dirname, "../..");
const cfg = JSON.parse(readFileSync(join(repo, "scripts/art/prompts.json"), "utf8")) as Prompts;
const examples = JSON.parse(
  readFileSync(join(repo, "docs/brand/tools/examples-art.json"), "utf8"),
) as {
  style: string;
  items: { id: string; framing: string }[];
};

// The guide itself, so a prompt and the guide's words can only change together.
const guide = readFileSync(join(repo, "docs/brand/brand-guidelines.md"), "utf8");
const flat = (text: string | undefined) => text?.replace(/\s+/g, " ").trim();
const guideFraming = (asset: string) =>
  new RegExp(`^\\| \\*\\*${asset}\\*\\*[^|]*\\| "([^"]+)" \\|`, "m").exec(guide)?.[1];

const BG = "alone on a plain flat light grey background.";
const BASE_HEAD =
  "One deep round ceramic bowl with a warm off-white glaze and a thin soy-brown rim line, filled to just below the rim with ";
const BASE_TAIL = ", centered, " + BG;
const RAMEKIN_HEAD =
  "One small round ceramic dipping sauce cup with straight sides, a warm off-white glaze and a thin soy-brown rim line, the whole outside wall and base visible, filled with ";
const SHARED = ["bowl", "sauce-cup", "squeeze-bottle"];

describe("art prompts", () => {
  it("has one prompt per catalog entry plus the 3 shared assets", () => {
    expect(cfg.items).toHaveLength(81);
    expect(cfg.items.map((i) => i.id)).toEqual([...REGISTRY.map((r) => r.id), ...SHARED]);
  });

  it("uses the brand guide's style block verbatim", () => {
    const style = flat(/STYLE = "([^"]+)"/.exec(guide)?.[1]);
    expect(style).toBeDefined();
    expect(cfg.style).toBe(style);
    expect(examples.style).toBe(style);
  });

  it("uses the guide's framing for bases, sauces, the ramekin and the shared assets", () => {
    const framed = (asset: string, subject: string) =>
      guideFraming(asset)?.replace(/\{[^}]+\}/, () => subject);
    const framingOf = (id: string) => cfg.items.find((i) => i.id === id)?.framing;
    expect(framingOf("quinoa")).toBe(
      framed("Base", "fluffy fine-grained tri-color quinoa, tiny white, red and black grains"),
    );
    expect(framingOf("s-soy")).toBe(framed("Sauce ramekin", "glossy dark brown soy sauce"));
    expect(framingOf("bowl")).toBe(guideFraming("Bowl"));
    expect(framingOf("sauce-cup")).toBe(guideFraming("Sauce cup"));
    expect(framingOf("squeeze-bottle")).toBe(guideFraming("Squeeze bottle"));
    const vessels = JSON.parse(
      readFileSync(join(repo, "scripts/art/pipeline/vessels.json"), "utf8"),
    ) as { ramekin: { prompt: string } };
    expect(vessels.ramekin.prompt).toBe(`${guideFraming("Empty ramekin") ?? ""} ${cfg.style}`);
  });

  it("asks for the drawn look's camera, never a top-down view", () => {
    expect(cfg.style).toContain("camera tilted down about 35 degrees");
    for (const item of cfg.items)
      expect(`${item.framing} ${cfg.style}`, item.id).not.toMatch(/directly above|top-down|linen/i);
  });

  it("frames each kind with the guide's template and size", () => {
    const bases = new Set(INGREDIENTS.filter((i) => i.step === "base").map((i) => i.id));
    for (const item of cfg.items) {
      const entry = REGISTRY.find((r) => r.id === item.id);
      if (entry?.kind === "ingredient") {
        const kind = bases.has(item.id) ? "base" : "portion";
        expect(item.kind, item.id).toBe(kind);
        if (kind === "base") {
          expect(item.framing.startsWith(BASE_HEAD), item.id).toBe(true);
          expect(item.framing.endsWith(BASE_TAIL), item.id).toBe(true);
        } else {
          expect(item.framing.endsWith(`, ${BG}`), item.id).toBe(true);
        }
      } else if (entry?.kind === "sauce") {
        expect(item.kind, item.id).toBe("ramekin");
        expect(item.framing.startsWith(RAMEKIN_HEAD), item.id).toBe(true);
        expect(item.framing.endsWith(`, centered, ${BG}`), item.id).toBe(true);
      } else {
        expect(item.kind, item.id).toBe(item.id);
      }
      expect(item.size, item.id).toBe(item.id === "bowl" ? 1024 : 768);
      expect(item.size % 16, item.id).toBe(0);
      expect(item.seeds.length, item.id).toBeGreaterThan(0);
    }
  });

  it("never asks for the chopped look the Plating rules forbid", () => {
    for (const item of cfg.items) {
      expect(item.framing, item.id).not.toMatch(/\b(pieces?|chunks?|scattered)\b/i);
      expect(item.framing, item.id).not.toMatch(/(?<!neat |rounded )heap of/i);
    }
  });

  it("reuses the approved example prompts verbatim", () => {
    const reused = cfg.items.filter((i) => i.example);
    expect(reused.length).toBe(11);
    for (const item of reused) {
      const ex = examples.items.find((e) => e.id === item.example);
      expect(ex, item.id).toBeDefined();
      expect(item.framing, item.id).toBe(ex?.framing);
    }
  });

  it("records counts that fit schnell's T5 window and the 150-word budget", () => {
    for (const item of cfg.items) {
      const prompt = `${item.framing} ${cfg.style}`;
      expect(item.words, item.id).toBe(prompt.split(/\s+/).length);
      expect(item.words, item.id).toBeLessThanOrEqual(150);
      expect(item.t5Tokens, item.id).toBeGreaterThan(item.words);
      expect(item.t5Tokens, item.id).toBeLessThanOrEqual(cfg.maxT5Tokens);
    }
  });

  it("dry run lists every prompt and rejects unknown ids", () => {
    const script = join(repo, "scripts/art/generate-local.mjs");
    const out = execFileSync(
      "node",
      [script, "--dry-run", "--out", join(repo, "node_modules/.cache/no-art")],
      {
        encoding: "utf8",
        env: { ...process.env, HOME: "/nonexistent" },
      },
    );
    expect(out).toContain("81 images (81 prompts)");
    expect(() =>
      execFileSync("node", [script, "--dry-run", "--only", "not-an-id"], {
        stdio: "pipe",
        env: { ...process.env, HOME: "/nonexistent" },
      }),
    ).toThrow(/unknown id/);
  });
});
