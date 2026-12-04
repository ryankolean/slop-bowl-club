// Safari on iPhone and iPad has no install API, so the card opens the 3 Add to Home Screen steps
// instead (N01 B). iPadOS reports a Mac platform; touch points tell the two apart.
export type Device = { userAgent: string; platform: string; maxTouchPoints: number };

export function isIos(d: Device): boolean {
  if (/iPhone|iPad|iPod/.test(d.userAgent)) return true;
  return d.platform === "MacIntel" && d.maxTouchPoints > 1;
}

export function currentDeviceIsIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return isIos(navigator);
}
