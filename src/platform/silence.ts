// T40a: no test run or dev session plays sound through the machine's speakers. This gate sits below
// the user's sound toggle, so muted() and the header toggle look the same either way.

export interface SilenceEnv {
  navigator?: { webdriver?: boolean } | undefined;
  // A Vite dev server or a fixtures build (`npm run dev:worker`, e2e). Production deploys are neither.
  dev?: boolean;
  // VITE_SBC_SOUND: "on" lets a dev build play sound.
  sound?: string | undefined;
}

export function currentSilenceEnv(
  navigator: SilenceEnv["navigator"] = globalThis.navigator,
): SilenceEnv {
  const sound: unknown = import.meta.env.VITE_SBC_SOUND;
  return {
    navigator,
    dev: import.meta.env.DEV || import.meta.env["VITE_FIXTURES"] === true,
    sound: typeof sound === "string" ? sound : undefined,
  };
}

// Every Playwright browser (Chromium and WebKit) sets navigator.webdriver, so automation is always
// silent, even with the opt-in.
export function isSilenced(env: SilenceEnv = currentSilenceEnv()): boolean {
  if (env.navigator?.webdriver === true) return true;
  return env.dev === true && env.sound !== "on";
}
