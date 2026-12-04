// First, so Chrome's install prompt is saved even when it fires before the app renders (N01).
import "./install/capture.ts";
import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles/reset.css";
import "./styles/tokens.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element in index.html");

let page: ReactNode = <App />;
// The fixture route (C9) exists only in dev and `--mode fixtures` builds. VITE_FIXTURES is a
// build-time constant, so production drops this block and every src/dev module with it.
if (import.meta.env.VITE_FIXTURES === true) {
  const { matchDevRoute } = await import("./dev/routes.ts");
  const dev = matchDevRoute(location.pathname);
  if (dev) {
    const { FixtureRoute } = await import("./dev/FixtureRoute.tsx");
    page = <FixtureRoute id={dev.id} />;
  }
}

createRoot(root).render(<StrictMode>{page}</StrictMode>);
