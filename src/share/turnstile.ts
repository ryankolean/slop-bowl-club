// The invisible Turnstile widget (spec: Sharing > Unique-bowl image cache; Security and abuse). The
// script loads on first use, not with the page. Each token is single use: one widget per request,
// removed once it answers. Every failure (script blocked, offline, challenge error, timeout) gives
// null, and the caller skips the upload silently.

export const TURNSTILE_SCRIPT =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
/** Long enough for a slow phone to pass the invisible challenge, short enough to give up quietly. */
export const TOKEN_TIMEOUT_MS = 15_000;

type RenderOptions = {
  sitekey: string;
  action: string;
  cData: string;
  execution: "execute";
  appearance: "interaction-only";
  callback: (token: string) => void;
  "error-callback": () => void;
  "expired-callback": () => void;
  "timeout-callback": () => void;
};

export interface TurnstileApi {
  render: (el: HTMLElement, o: RenderOptions) => string | null | undefined;
  execute: (el: HTMLElement | string) => void;
  remove: (id: string) => void;
}

export interface TurnstileEnv {
  document: Document;
  win: { turnstile?: TurnstileApi };
  siteKey: string | undefined;
  timeoutMs?: number;
}

export interface TurnstileClient {
  token(action: string, cdata: string): Promise<string | null>;
}

export function createTurnstile(env: TurnstileEnv): TurnstileClient {
  let loading: Promise<TurnstileApi | null> | null = null;

  function load(): Promise<TurnstileApi | null> {
    if (env.win.turnstile) return Promise.resolve(env.win.turnstile);
    loading ??= new Promise<TurnstileApi | null>((resolve) => {
      const s = env.document.createElement("script");
      const fail = () => {
        clearTimeout(stalled);
        s.remove();
        resolve(null);
      };
      // A request that never settles (flaky network, a blocker that holds it) must not hold every
      // later upload in the session: give up on it after the same timeout as the widget.
      const stalled = setTimeout(fail, env.timeoutMs ?? TOKEN_TIMEOUT_MS);
      s.src = TURNSTILE_SCRIPT;
      s.async = true;
      s.onload = () => {
        clearTimeout(stalled);
        resolve(env.win.turnstile ?? null);
      };
      s.onerror = fail;
      env.document.head.append(s);
    }).then((api) => {
      // A blocked script may load next time (back online, extension off): let it try again.
      if (!api) loading = null;
      return api;
    });
    return loading;
  }

  return {
    async token(action, cdata) {
      const siteKey = env.siteKey;
      if (!siteKey) return null;
      const api = await load();
      if (!api) return null;
      const host = env.document.createElement("div");
      host.hidden = true;
      host.dataset["turnstile"] = action;
      env.document.body.append(host);
      let id: string | null | undefined = null;
      return new Promise<string | null>((resolve) => {
        let settled = false;
        const timer = setTimeout(() => {
          done(null);
        }, env.timeoutMs ?? TOKEN_TIMEOUT_MS);
        function done(t: string | null) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          try {
            if (id) api?.remove(id);
          } catch {
            // Already gone.
          }
          host.remove();
          resolve(t);
        }
        try {
          id = api.render(host, {
            sitekey: siteKey,
            action,
            cData: cdata,
            execution: "execute",
            appearance: "interaction-only",
            callback: (t) => {
              done(t);
            },
            "error-callback": () => {
              done(null);
            },
            "expired-callback": () => {
              done(null);
            },
            "timeout-callback": () => {
              done(null);
            },
          });
          api.execute(host);
        } catch {
          done(null);
        }
      });
    },
  };
}
