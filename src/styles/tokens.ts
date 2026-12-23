// Contract C8 (docs/factory/contracts.md). Names are frozen; values follow the spec where it gives
// them and stay provisional until the brand pass (open decisions D9 and D10). tokens.css holds the
// same values for CSS; tests/contract/fixtures.test.ts keeps the two in sync through cssVars().
// No imports: canvas and export code read these, and src/styles depends on nothing.

export const COLOR = {
  surface: "#f6f1e7",
  card: "#fffdf8",
  ink: "#2a2118",
  ink2: "#5f5346",
  /** The art's line (brand guide section 6): set-down effects (T60). */
  artLine: "#7a4f1e",
  /** Drawn frames (T66): the outline, the hard shade on paper and on the accent, a picked fill. */
  line: "#3d2614",
  cardShade: "#eadcc2",
  accentShade: "#96300f",
  selected: "#fff3e4",
  accent: "#b8401a",
  accentInk: "#ffffff",
  focus: "#1d5fd1",
  danger: "#b3261e",
  // Only a border or dot on a neutral pill (spec: Allergen tag contrast), so 3:1 is the bar.
  allergen: {
    peanut: "#9a6416",
    treenut: "#7a4f26",
    sesame: "#8a7012",
    soy: "#55731b",
    gluten: "#a0670f",
    dairy: "#2f6fb3",
    egg: "#9a7a00",
    fish: "#1f6a88",
    shellfish: "#c2402b",
  },
  diet: { vegan: "#2f7a50", vegetarian: "#4e7f25", omni: "#7c5e4b" },
} as const;

export const SPACE = [4, 8, 12, 16, 24, 32] as const;
export const GUTTER = 16;

export const ZONE = {
  header: 44,
  meter: 40,
  tabs: 40,
  steprow: 40,
  actionbar: 60,
  // Fractions of 100dvh, except `scrolled` and the caps (px).
  bowl: {
    open: 0.4,
    picked: 0.28,
    scrolled: 112,
    short: { open: 0.36, picked: 0.24, scrolled: 96 },
    caps: { open: 360, picked: 260 },
  },
  // Desktop bowl pane width: 45% from 1024 to 1279, half from 1280.
  pane: { desktop: 0.45, wide: 0.5 },
} as const;

export const BP = {
  xs: 360,
  phoneL: 430,
  tablet: 600,
  desktop: 1024,
  wide: 1280,
  xl: 1600,
  shortH: 700,
} as const;

export const CONTENT_MAX = 1440;

export const TARGET = { tapMin: 44, tagMin: 24, cardPortionGap: 8 } as const;

// D9: M PLUS Rounded 1c, self-hosted Latin subsets (src/styles/fonts.ts; brand guide, Typography).
export const FONT = {
  display:
    '"M PLUS Rounded 1c", "M PLUS Rounded 1c Fallback", ui-rounded, "SF Pro Rounded", system-ui, sans-serif',
  body: '"M PLUS Rounded 1c", "M PLUS Rounded 1c Fallback", ui-rounded, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  mono: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
} as const;

// F01 type sizes 11 / 12 / 13 / 15 / 22, plus a display size for the Reveal name.
export const TYPE = [11, 12, 13, 15, 22, 32] as const;

export const SHAPE = {
  card: 12,
  pill: 999,
  // The one shared soft shadow, light from the upper left, so it falls down and to the right.
  shadowTable: "2px 4px 12px rgb(42 33 24 / 0.18)",
} as const;

export const MOTION = {
  press: { ms: 80, scale: 0.96 },
  swapOut: 100,
  stagger: { ms: 30, max: 8 },
  flip: 250,
  toast: { in: 200, hold: { short: 2000, long: 5000 } },
  reducedFade: 150,
  replayMax: 4000,
  signatureMax: 600,
  liveDebounce: 400,
  undo: 5000,
  wiggleAt: 4000,
} as const;

export const Z = { scrim: 20, sheet: 30, popover: 40, toast: 50 } as const;

const px = (n: number): string => `${n}px`;
const dvh = (f: number): string => `${Math.round(f * 100)}dvh`;
const pct = (f: number): string => `${Math.round(f * 100)}%`;
const ms = (n: number): string => `${n}ms`;

/** Every custom property tokens.css declares, with its exact value. */
export function cssVars(): Record<string, string> {
  const vars: Record<string, string> = {
    "--c-surface": COLOR.surface,
    "--c-card": COLOR.card,
    "--c-ink": COLOR.ink,
    "--c-ink-2": COLOR.ink2,
    "--c-art-line": COLOR.artLine,
    "--c-line": COLOR.line,
    "--c-card-shade": COLOR.cardShade,
    "--c-accent-shade": COLOR.accentShade,
    "--c-selected": COLOR.selected,
    "--c-accent": COLOR.accent,
    "--c-accent-ink": COLOR.accentInk,
    "--c-focus": COLOR.focus,
    "--c-danger": COLOR.danger,
  };
  for (const [k, v] of Object.entries(COLOR.allergen)) vars[`--c-allergen-${k}`] = v;
  for (const [k, v] of Object.entries(COLOR.diet)) vars[`--c-diet-${k}`] = v;
  SPACE.forEach((v, i) => (vars[`--s-${i + 1}`] = px(v)));
  vars["--gutter"] = px(GUTTER);
  vars["--z-header"] = px(ZONE.header);
  vars["--z-meter"] = px(ZONE.meter);
  vars["--z-tabs"] = px(ZONE.tabs);
  vars["--z-steprow"] = px(ZONE.steprow);
  vars["--z-actionbar"] = px(ZONE.actionbar);
  vars["--z-bowl-open"] = dvh(ZONE.bowl.open);
  vars["--z-bowl-picked"] = dvh(ZONE.bowl.picked);
  vars["--z-bowl-scrolled"] = px(ZONE.bowl.scrolled);
  vars["--z-bowl-open-short"] = dvh(ZONE.bowl.short.open);
  vars["--z-bowl-picked-short"] = dvh(ZONE.bowl.short.picked);
  vars["--z-bowl-scrolled-short"] = px(ZONE.bowl.short.scrolled);
  vars["--z-bowl-open-cap"] = px(ZONE.bowl.caps.open);
  vars["--z-bowl-picked-cap"] = px(ZONE.bowl.caps.picked);
  vars["--z-pane-desktop"] = pct(ZONE.pane.desktop);
  vars["--z-pane-wide"] = pct(ZONE.pane.wide);
  vars["--content-max"] = px(CONTENT_MAX);
  vars["--tap-min"] = px(TARGET.tapMin);
  vars["--tag-min"] = px(TARGET.tagMin);
  vars["--card-portion-gap"] = px(TARGET.cardPortionGap);
  vars["--f-display"] = FONT.display;
  vars["--f-body"] = FONT.body;
  vars["--f-mono"] = FONT.mono;
  TYPE.forEach((v, i) => (vars[`--t-${i + 1}`] = px(v)));
  vars["--r-card"] = px(SHAPE.card);
  vars["--r-pill"] = px(SHAPE.pill);
  vars["--shadow-table"] = SHAPE.shadowTable;
  vars["--m-press"] = ms(MOTION.press.ms);
  vars["--m-press-scale"] = String(MOTION.press.scale);
  vars["--m-flip"] = ms(MOTION.flip);
  vars["--m-fade"] = ms(MOTION.reducedFade);
  vars["--zi-scrim"] = String(Z.scrim);
  vars["--zi-sheet"] = String(Z.sheet);
  vars["--zi-popover"] = String(Z.popover);
  vars["--zi-toast"] = String(Z.toast);
  return vars;
}
