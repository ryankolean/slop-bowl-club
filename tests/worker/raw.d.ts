// Vite `?raw` imports in worker tests (the worker tsconfig does not load vite/client).
declare module "*?raw" {
  const text: string;
  export default text;
}
