// The routed page's error boundary (T21c). Without one, a page that cannot load or render takes the
// whole app down to an empty screen. A page file that is gone after a release gets one reload at
// the address already in the address bar; everything else gets the error screen. It watches the
// page that is showing, not Vite's `vite:preloadError`, which also fires for the video encoder.
import { Component, type ReactNode } from "react";
import { getPlatform } from "../../platform/index.ts";
import { PageLoadError, claimReload, reloadPage, siteAnswers } from "../../platform/recovery.ts";
import { PageError } from "./PageError.tsx";

type Props = { path: string; children: ReactNode };
type State = { path: string; error: unknown; show: boolean };

export class PageBoundary extends Component<Props, State> {
  override state: State = { path: this.props.path, error: null, show: false };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    // A missing file shows nothing until the reload is ruled out, so the screen never flashes.
    return { error, show: !(error instanceof PageLoadError) };
  }

  // Going to another page leaves the error behind.
  static getDerivedStateFromProps(props: Props, state: State): State | null {
    return props.path === state.path ? null : { path: props.path, error: null, show: false };
  }

  override componentDidCatch(error: unknown): void {
    if (error instanceof PageLoadError) void this.recover(error);
  }

  private async recover(error: PageLoadError): Promise<void> {
    const reachable = await siteAnswers();
    // The person may have gone elsewhere while the site was asked: leave that page alone.
    if (this.state.error !== error) return;
    // Claimed only now, with the reload: a claim held while waiting would cost the next page its own.
    if (reachable && claimReload(getPlatform().storage)) reloadPage();
    else this.setState({ show: true });
  }

  override render(): ReactNode {
    if (this.state.error === null) return this.props.children;
    if (!this.state.show) return null;
    // Keyed by path: each failing page gets its own screen, so its title takes focus and is read.
    return <PageError key={this.state.path} missing={this.state.error instanceof PageLoadError} />;
  }
}
