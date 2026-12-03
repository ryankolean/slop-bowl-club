// Import boundaries follow docs/factory/contracts.md "Import boundaries". Paths in `files` start
// with `**/` so the lint fixture under tests/lint/src/lib proves the shared-layer rule.
import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

/** @param {string} layer */
const msg = (layer) => `Not allowed in ${layer}: see docs/factory/contracts.md, Import boundaries.`;

const REACT = ["react", "react/*", "react-dom", "react-dom/*", "@gsap/react"];
const GSAP = ["gsap", "gsap/*", "@gsap/react"];
const WORKER = ["**/worker", "**/worker/**"];
const COMPONENTS = ["**/components", "**/components/**"];
const STATE = ["**/state", "**/state/**"];
const MOTION = ["**/motion", "**/motion/**"];
const PLATFORM = ["**/platform", "**/platform/**"];
const DOM_GLOBALS = [
  "window",
  "document",
  "navigator",
  "localStorage",
  "sessionStorage",
  "location",
  "history",
].map((name) => ({ name, message: "Shared and state code stays DOM-free; use src/platform." }));

/**
 * One no-restricted-imports entry per layer.
 * @param {string[]} files
 * @param {string} layer
 * @param {string[]} group
 * @param {import("eslint").Linter.RulesRecord} [extra]
 * @returns {import("eslint").Linter.Config}
 */
const restrict = (files, layer, group, extra = {}) => ({
  files,
  rules: {
    "no-restricted-imports": [
      "error",
      { patterns: [{ group: [...new Set(group)], message: msg(layer) }] },
    ],
    ...extra,
  },
});

export default defineConfig([
  globalIgnores([
    "dist",
    "coverage",
    ".wrangler",
    "playwright-report",
    "test-results",
    "docs/wireframes",
    "src/art/manifest.ts",
    "src/art/version.ts",
    "tests/lint/**/*.fixture.ts",
    // Agent worktrees live inside the checkout; each one lints itself.
    ".claude/worktrees",
  ]),
  {
    files: ["**/*.{ts,tsx,js,mjs}"],
    extends: [js.configs.recommended, tseslint.configs.strictTypeChecked],
    languageOptions: {
      ecmaVersion: 2022,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      // Ambient `declare global { namespace Cloudflare {...} }` is how Workers types are extended.
      "@typescript-eslint/no-namespace": ["error", { allowDeclarations: true }],
    },
  },
  {
    files: ["**/*.{js,mjs}"],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
  {
    // Pre-existing art generator (art lane); its tuple destructuring names every column.
    files: ["scripts/art/placeholder-bottles.mjs"],
    rules: { "@typescript-eslint/no-unused-vars": "off" },
  },
  {
    files: ["src/**/*.{ts,tsx}", "tests/unit/**", "tests/lint/**"],
    plugins: { "react-hooks": reactHooks },
    rules: reactHooks.configs.recommended.rules,
    languageOptions: { globals: globals.browser },
  },

  restrict(
    ["**/src/contracts/**", "**/src/data/**", "**/src/lib/**"],
    "src/contracts, src/data and src/lib",
    [...REACT, ...GSAP, ...WORKER, ...COMPONENTS, ...STATE, ...MOTION, ...PLATFORM],
    { "no-restricted-globals": ["error", ...DOM_GLOBALS] },
  ),
  restrict(["**/src/state/**"], "src/state", [...GSAP, ...WORKER, ...COMPONENTS, ...MOTION], {
    "no-restricted-globals": ["error", ...DOM_GLOBALS],
  }),
  restrict(["**/src/art/**", "**/src/motion/**"], "src/art and src/motion", [
    ...REACT.filter((p) => p !== "@gsap/react"),
    ...WORKER,
    ...COMPONENTS,
  ]),
  restrict(["**/src/platform/**"], "src/platform", [...WORKER, ...COMPONENTS, ...STATE]),
  restrict(["**/src/audio/**"], "src/audio", [...WORKER, ...COMPONENTS]),
  // src/share may use the Toast `toast()` helper only. Gitignore patterns cannot re-include a
  // child of an excluded directory, so the bare `**/components` entry is left out here.
  restrict(["**/src/share/**"], "src/share", [
    ...WORKER,
    "**/components/**",
    "!**/components/Toast",
    "!**/components/Toast/**",
  ]),
  restrict(["**/src/styles/**/*.ts"], "src/styles", ["*", "**/*"]),
  restrict(
    ["**/src/dev/**", "**/src/components/**", "**/src/pages/**", "src/*.{ts,tsx}"],
    "UI code",
    WORKER,
  ),
  restrict(["worker/**"], "worker/", [
    ...REACT,
    ...GSAP,
    ...COMPONENTS,
    ...STATE,
    ...MOTION,
    ...PLATFORM,
    "**/src/art/**",
    "!**/src/art/version",
    "!**/src/art/version.ts",
  ]),
]);
