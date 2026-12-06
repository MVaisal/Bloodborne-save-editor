import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import path from "node:path";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const webShim = (file) => path.resolve(rootDir, "src/web", file);

// Web build of the save editor: same frontend as the Tauri app, but
// every `@tauri-apps/*` import is aliased to the browser shims in
// `src/web/` (backed by the BbSave WebAssembly core in `src/wasm-pkg/`).
// The Tauri build keeps using `vite.config.mjs` untouched.
export default defineConfig({
  plugins: [react()],
  base: "./",
  define: {
    "import.meta.env.VITE_WEB": JSON.stringify("true"),
  },
  resolve: {
    alias: [
      { find: /^@tauri-apps\/api\/core$/, replacement: webShim("tauri-core.js") },
      { find: /^@tauri-apps\/api\/path$/, replacement: webShim("tauri-path.js") },
      { find: /^@tauri-apps\/plugin-dialog$/, replacement: webShim("plugin-dialog.js") },
      { find: /^@tauri-apps\/plugin-shell$/, replacement: webShim("plugin-shell.js") },
      { find: /^@tauri-apps\/plugin-updater$/, replacement: webShim("plugin-updater.js") },
    ],
  },
  build: {
    outDir: "dist-web",
  },
  clearScreen: false,
  server: {
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
});
