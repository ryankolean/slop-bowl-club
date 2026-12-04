// T39: the web app manifest and head tags the spec asks for (Install and native apps; N01 D).
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../..");
const read = (p: string) => readFileSync(resolve(ROOT, p), "utf8");

type Icon = { src: string; sizes: string; type: string; purpose?: string };
const manifest = JSON.parse(read("public/manifest.webmanifest")) as {
  name: string;
  short_name: string;
  start_url: string;
  scope?: string;
  display: string;
  orientation?: string;
  theme_color: string;
  background_color: string;
  icons: Icon[];
};

function pngSize(file: string): [number, number] {
  const b = readFileSync(resolve(ROOT, "public", file.replace(/^\//, "")));
  expect(b.subarray(1, 4).toString("ascii")).toBe("PNG");
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

describe("web app manifest", () => {
  it("names the app and launches standalone at /?src=app", () => {
    expect(manifest.name).toBe("Slop Bowl Club");
    expect(manifest.short_name).toBe("Slop Club");
    expect(manifest.start_url).toBe("/?src=app");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
  });

  it("prefers portrait without locking it", () => {
    expect(manifest.orientation).toBe("any");
  });

  it("uses the brand colors from the tokens", () => {
    const tokens = read("src/styles/tokens.css");
    const token = (name: string) => new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`).exec(tokens)?.[1];
    expect(manifest.theme_color).toBe(token("c-accent"));
    expect(manifest.background_color).toBe(token("c-surface"));
  });

  it("ships 192, 512 and maskable PNG icons at their stated sizes", () => {
    const find = (sizes: string, purpose: string) =>
      manifest.icons.find((i) => i.sizes === sizes && (i.purpose ?? "any") === purpose);
    for (const [sizes, purpose] of [
      ["192x192", "any"],
      ["512x512", "any"],
      ["512x512", "maskable"],
    ] as const) {
      const icon = find(sizes, purpose);
      expect(icon, `${sizes} ${purpose}`).toBeTruthy();
      if (!icon) continue;
      expect(icon.type).toBe("image/png");
      const n = Number(sizes.split("x")[0]);
      expect(pngSize(icon.src)).toEqual([n, n]);
    }
  });
});

describe("index.html install tags", () => {
  const html = read("index.html");

  it("sets the theme color to the manifest's", () => {
    expect(html).toContain(`<meta name="theme-color" content="${manifest.theme_color}" />`);
  });

  it("gives iPhone a 180 px touch icon", () => {
    const href = /<link rel="apple-touch-icon" href="([^"]+)"/.exec(html)?.[1];
    expect(href).toBeTruthy();
    expect(pngSize(href ?? "")).toEqual([180, 180]);
  });

  it("ships no service worker (spec: no service worker in v1)", () => {
    expect(existsSync(resolve(ROOT, "public/sw.js"))).toBe(false);
  });
});
