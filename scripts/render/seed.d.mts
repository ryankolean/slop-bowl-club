// Types for seed.mjs.
export type SeedOptions = {
  origin: string;
  adminKey: string;
  artVersion: string;
  images: readonly { key: string; body: Uint8Array }[];
  fetch?: typeof fetch;
  wait?: (ms: number) => Promise<unknown>;
  log?: (line: string) => void;
  healthTries?: number;
  putTries?: number;
  rolloutTries?: number;
};
export function seed(o: SeedOptions): Promise<number>;
