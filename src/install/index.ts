// The install entry points (N01). Importing this module starts the prompt capture.
export {
  canPromptInstall,
  promptInstall,
  subscribeInstall,
  type InstallOutcome,
} from "./capture.ts";
export { currentDeviceIsIos, isIos, type Device } from "./ios.ts";
export {
  SNOOZE_MS,
  installCardVisible,
  snoozeInstall,
  snoozedUntil,
  type InstallContext,
} from "./rules.ts";
