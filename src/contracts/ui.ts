// Contract C9 (docs/factory/contracts.md): prop types for every component in the spec's Repo layout,
// the App entry, toasts and the dev fixtures. Event props are verbs; data props are domain types,
// never pre-formatted strings. Types only: nothing here runs.
import type {
  Allergen,
  Bowl,
  BuilderStep,
  DerivedBowl,
  Filters,
  Ingredient,
  Macros,
  Pick,
  Portion,
  SauceComponent,
  SaucePreset,
  SavedBowl,
  Step,
} from "./domain.ts";
// C9 defines Overlay in src/state/types.ts and the fixture state as BowlState. Type-only, so the
// pure-layer boundary (no runtime state code in contracts) still holds.
// eslint-disable-next-line no-restricted-imports -- C9 re-exports these state types by design.
import type { BowlState, LiveBowl, Overlay, Rejection } from "../state/types.ts";

export type { Overlay };

// App entry. Fixtures and tests mount the real app through it.

export type FixtureFlags = {
  offline?: boolean;
  noWebShare?: boolean;
  firstVisit?: boolean;
  standalone?: boolean;
  art?: "placeholder" | "kits";
};

export type AppProps = {
  initialPath?: string;
  initialState?: BowlState;
  filters?: Filters;
  overlay?: Overlay;
  flags?: FixtureFlags;
};

// Fixtures (src/dev/fixtures/<id>.ts, one default export each, collected with import.meta.glob).

/** A wireframe id plus an optional `-<variant>`, for example `w02` or `w05-limit`. */
export type FixtureId = string;

export type Fixture = {
  id: FixtureId;
  route: string;
  state: BowlState;
  filters?: Filters;
  overlay?: Exclude<Overlay, null>;
  viewport?: { w: number; h: number };
  scroll?: number;
  flags?: FixtureFlags;
  expect?: {
    visible?: string[];
    order?: string[];
    zones?: Record<string, number>;
    bowlZone?: { pctOfViewport: number };
  };
  wireframe?: string;
  spec?: string;
  harness?: "app" | "primitives";
};

// Toasts (T29, src/components/Toast/index.ts exports `toast(o: ToastOptions): void`).

export type ToastOptions = { text: string; undo?: () => void; hold?: "short" | "long" };

// Builder.

/** Bowl zone size: before the first pick, after it, and while the grid is scrolled. */
export type BowlZone = "open" | "picked" | "scrolled";

export type BowlProps = {
  bowl: Bowl;
  live: LiveBowl;
  zone: BowlZone;
  rejection: Rejection | null;
  /** The `<step>:<id>` of a wedge to highlight (desktop hover on its card), or null. */
  highlight: string | null;
  /** Items in the bowl that the current filters exclude, shown with the conflict warning. */
  filteredIds: string[];
  onWedge: (step: Step, id: string) => void;
  onHover?: (key: string | null) => void;
};

export type ProteinMeterProps = { macros: Macros };

export type StepTabsProps = {
  step: BuilderStep;
  bowl: Bowl;
  onStep: (step: BuilderStep) => void;
};

export type FilterBarProps = {
  filters: Filters;
  /** "button" collapses chips behind one Filters button (phones); "chips" shows them inline. */
  layout: "button" | "chips";
  onFilters: (f: Filters) => void;
  onOpen: () => void;
};

export type IngredientCardProps = {
  ingredient: Ingredient;
  /** The pick when the item is in the bowl, otherwise null. */
  pick: Pick | null;
  /** Grams for the current portion, or for Regular when unselected. */
  grams: number;
  filtered: boolean;
  rejection: Rejection | null;
  onToggle: (id: string) => void;
  onPortion: (id: string, portion: Portion) => void;
  onHover?: (id: string | null) => void;
};

export type AllergenTagsProps = {
  allergens: Allergen[];
  compact?: boolean;
  /** Standalone tag rows open the legend; tags inside cards are not separate targets. */
  onOpenLegend?: (allergen: Allergen) => void;
};

export type LegendProps = {
  open: boolean;
  layout: "sheet" | "popover";
  highlight?: Allergen;
  onClose: () => void;
};

export type SauceStationProps = {
  draft: BowlState["draft"];
  components: SauceComponent[];
  presets: SaucePreset[];
  rejection: Rejection | null;
  /** Mobile bottom sheet, or the desktop right pane. */
  layout: "sheet" | "pane";
  onToggle: (componentId: string) => void;
  onPreset: (presetId: string) => void;
  onCommit: () => void;
  onClose: () => void;
};

// Reveal and after.

export type RevealProps = {
  bowl: Bowl;
  derived: DerivedBowl;
  code: string;
  servings: number;
  source: BowlState["source"];
  edited: boolean;
  saved: boolean;
  onServings: (n: number) => void;
  onShare: () => void;
  onSave: () => void;
  onEdit: () => void;
  onSurprise: () => void;
  onStartOver: () => void;
  /** Shared bowls only: opens the bowl in the builder. */
  onRemix: () => void;
  /** M2 (T51): Post to the Slop Feed. */
  onPublish?: () => void;
};

export type MacroPanelProps = { macros: Macros; servings: number };

export type GroceryListProps = { bowl: Bowl; derived: DerivedBowl; servings: number };

export type ShareSheetProps = {
  open: boolean;
  code: string;
  bowl: Bowl;
  derived: DerivedBowl;
  onClose: () => void;
  /** Backed by exportVideo in src/share/video/index.ts (T36 stub, T45). */
  onSaveVideo?: () => void;
};

export type MyBowlsProps = {
  bowls: SavedBowl[];
  /** Codes that no longer decode; shown greyed with "Can't rebuild this one". */
  brokenCodes: string[];
  onOpen: (code: string) => void;
  onRemove: (code: string) => void;
};

// M2 (T48 to T52). Provisional shapes; the API contract C11 owns the wire types.

export type FeedItem = { id: string; code: string; name: string; spoons: number; votes: number };

export type FeedProps = {
  items: FeedItem[];
  onOpen: (id: string) => void;
  onMore?: () => void;
};

export type SpoonsProps = {
  /** The viewer's rating from 1 to 5, or null before rating. */
  value: number | null;
  average: number;
  votes: number;
  onRate: (n: 1 | 2 | 3 | 4 | 5) => void;
};
