// Every route, wired once (C9): each maps to one lazy page module, and page tasks fill their own
// module without touching this file. Steps live in history state, not the path (spec, Navigation
// and history); sheet and Reveal entries go through the C10 history adapter, so this file only
// handles page-to-page moves, which the adapter does not cover.
import {
  createContext,
  createElement,
  lazy,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type ComponentType,
  type LazyExoticComponent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { ROUTES } from "./contracts/constants.ts";
import { PageLoadError, releaseReload } from "./platform/recovery.ts";

export type PageId = "landing" | "build" | "archetype" | "about" | "my" | "feed" | "published";

export type RouteMatch = { page: PageId; path: string; params: Record<string, string> };

const MODULE: Record<PageId, string> = {
  landing: "Landing",
  build: "Build",
  archetype: "Archetype",
  about: "About",
  my: "My",
  feed: "Feed",
  published: "Published",
};

type PageModule = { default: ComponentType };

// Collected, not listed: a page task adds `src/pages/<Module>.tsx` and its route picks it up with
// no edit here. Until then the route shows the shell's stub for that page.
const modules = import.meta.glob<PageModule>("./pages/*.tsx");

// The page boundary tells a missing page file from a page that broke by this error, and a file that
// loads gives the tab its one automatic reload back (T21c).
function loaded(file: Promise<PageModule>): Promise<PageModule> {
  return file.then(
    (m) => {
      releaseReload();
      return m;
    },
    (e: unknown) => {
      throw new PageLoadError(e);
    },
  );
}

function page(id: PageId): LazyExoticComponent<ComponentType> {
  const load = modules[`./pages/${MODULE[id]}.tsx`];
  if (load) return lazy(() => loaded(load()));
  return lazy(() =>
    loaded(import("./components/Shell/stubs.tsx").then((m) => ({ default: m.PAGE_STUBS[id] }))),
  );
}

export const PAGES: Record<PageId, LazyExoticComponent<ComponentType>> = {
  landing: page("landing"),
  build: page("build"),
  archetype: page("archetype"),
  about: page("about"),
  my: page("my"),
  feed: page("feed"),
  published: page("published"),
};

const TABLE: readonly [string, PageId][] = [
  [ROUTES.home, "landing"],
  [ROUTES.build, "build"],
  [ROUTES.share, "build"],
  [ROUTES.archetype, "archetype"],
  [ROUTES.about, "about"],
  [ROUTES.myBowls, "my"],
  [ROUTES.feed, "feed"],
  [ROUTES.published, "published"],
];

type Compiled = { re: RegExp; keys: string[]; page: PageId };

const COMPILED: readonly Compiled[] = TABLE.map(([pattern, page]) => {
  const keys: string[] = [];
  const body = pattern.replace(/:([a-z]+)/g, (_, key: string) => {
    keys.push(key);
    return "([^/]+)";
  });
  return { re: new RegExp(`^${body}/?$`), keys, page };
});

function decode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function findRoute(path: string): RouteMatch | null {
  for (const { re, keys, page } of COMPILED) {
    const m = re.exec(path);
    if (!m) continue;
    const params: Record<string, string> = {};
    keys.forEach((k, i) => (params[k] = decode(m[i + 1] ?? "")));
    return { page, path, params };
  }
  return null;
}

// Unknown paths land on the landing rather than a dead end.
export function matchRoute(path: string): RouteMatch {
  return findRoute(path) ?? { page: "landing", path, params: {} };
}

// The page the app opens on starts loading with this module, while the shell renders, instead of
// when React first renders its lazy component: on mobile that gap delayed the bowl on `/build` and
// `/s/:code` (T21b). `lazy()` later gets the same module, already loaded or in flight. A failed
// load surfaces there, so this one is not reported twice.
if (typeof window !== "undefined") {
  const opening = findRoute(window.location.pathname);
  if (opening) void modules[`./pages/${MODULE[opening.page]}.tsx`]?.().catch(() => undefined);
}

type RouterValue = { route: RouteMatch; navigate: (path: string) => void };

const RouterContext = createContext<RouterValue | null>(null);

// Marks the entry pushed over the landing for a shared link, so a remount does not add another.
const SHARE_ENTRY = "sbc:share";

function isShareEntry(state: unknown): boolean {
  return typeof state === "object" && state !== null && SHARE_ENTRY in state;
}

/**
 * Browser mode (no `initialPath`) follows the address bar: links push, Back re-renders. With an
 * `initialPath` (fixtures, tests) it routes in memory and never touches the address bar.
 */
export function RouterProvider(p: { initialPath?: string; children: ReactNode }) {
  const memory = p.initialPath !== undefined;
  const [path, setPath] = useState(() => p.initialPath ?? window.location.pathname);

  useEffect(() => {
    if (memory) return;
    // A shared link opens straight on a Reveal; Back from it goes to the landing (spec).
    if (matchRoute(window.location.pathname).params["code"] && !isShareEntry(history.state)) {
      const here = window.location.pathname + window.location.search;
      history.replaceState(null, "", ROUTES.home);
      history.pushState({ [SHARE_ENTRY]: true }, "", here);
    }
    const onPop = () => {
      setPath(window.location.pathname);
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
    };
  }, [memory]);

  const navigate = useCallback(
    (to: string) => {
      if (!memory) history.pushState(null, "", to);
      setPath(to);
    },
    [memory],
  );

  const value = useMemo(() => ({ route: matchRoute(path), navigate }), [path, navigate]);
  return createElement(RouterContext, { value }, p.children);
}

const OUTSIDE: RouterValue = { route: matchRoute("/"), navigate: () => undefined };

export function useRoute(): RouteMatch {
  return (use(RouterContext) ?? OUTSIDE).route;
}

export function useNavigate(): (path: string) => void {
  return (use(RouterContext) ?? OUTSIDE).navigate;
}

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { to: string };

/** An in-app link: a plain click routes in place; modified clicks open the browser's way. */
export function Link({ to, onClick, ...rest }: LinkProps) {
  const navigate = useNavigate();
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(to);
  };
  return createElement("a", { ...rest, href: to, onClick: handle });
}
