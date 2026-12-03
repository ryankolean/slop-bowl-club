// Contract C11 image storage. D1 now, R2 later: only worker/store/* changes.
export interface ImageStore {
  has(key: string): Promise<boolean>;
  get(key: string): Promise<ArrayBuffer | null>;
  putIfAbsent(key: string, jpeg: ArrayBuffer): Promise<"stored" | "exists">;
  delete(key: string): Promise<void>;
  usage(): Promise<{ count: number; bytes: number }>;
}
