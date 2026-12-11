import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ mode, command }) => ({
  plugins: [react()],
  define: {
    "import.meta.env.VITE_SITE_ORIGIN": JSON.stringify(
      process.env["VITE_SITE_ORIGIN"] ?? "http://localhost:8787",
    ),
    // The fixture route (T11) compiles only in dev or `--mode fixtures`; production tree-shakes it.
    "import.meta.env.VITE_FIXTURES": JSON.stringify(command === "serve" || mode === "fixtures"),
  },
  build: {
    target: "es2022",
    rolldownOptions: {
      output: {
        // Kit files share names (hero, portion), so the item id goes in front: a kit's URL says
        // which item it is, as a placeholder's does.
        assetFileNames: (asset) => {
          const kit = /src\/art\/kits\/([^/]+)\//.exec(asset.originalFileNames[0] ?? "");
          return kit ? `assets/${kit[1]}-[name]-[hash][extname]` : "assets/[name]-[hash][extname]";
        },
        codeSplitting: {
          groups: [{ name: "gsap", test: /node_modules[\\/](gsap|@gsap)[\\/]/ }],
        },
      },
    },
  },
}));
